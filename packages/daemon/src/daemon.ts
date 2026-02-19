import { performance } from "node:perf_hooks";
import type { IDaemonRuntime } from "./runtime.js";
import { writeToUnixSocket } from "./runtime.js";
import {
  DaemonMessageSchema,
  type DaemonMessageClaude,
  type DaemonMessage,
  type ClaudeMessage,
  DAEMON_VERSION,
} from "./shared.js";
import {
  RetryBackoff,
  type RetryConfig,
  DEFAULT_RETRY_CONFIG,
} from "./retry.js";
import {
  type MessageBufferEntry,
  killProcessGroup,
  createIdleWatchdog,
} from "./utils.js";
import { AgentFrontmatterReader } from "./frontmatter.js";
import type { DaemonEventAPIBody } from "./shared.js";
import type { ActiveProcessState } from "./types.js";
import type { AgentType } from "./adapter.types.js";
import { defaultRegistry, type AgentRegistry } from "./registry.js";
import { tracer, withSpan } from "./telemetry.js";

function formatError(error: unknown): object {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      ...(error.cause ? { cause: error.cause } : {}),
    };
  }
  return { value: error };
}

/**
 * Core daemon class that manages agent processes and message delivery.
 * Listens on a Unix socket for commands and spawns Claude CLI processes.
 */
export class FennecDaemon {
  private startTime: number = 0;
  private messageBuffer: MessageBufferEntry[] = [];
  private runtime: IDaemonRuntime;
  private mcpConfigPath: string | undefined;

  private activeProcesses: Map<string, ActiveProcessState> = new Map();

  private messageHandleDelay: number = 0;
  private messageFlushDelay: number = 0;
  private messageFlushTimer: NodeJS.Timeout | null = null;
  private uptimeReportingInterval: number = 0;
  private uptimeReportingTimer: NodeJS.Timeout | null = null;
  private isFlushInProgress: boolean = false;
  private pendingFlushRequired: boolean = false;
  private retryBackoff: RetryBackoff;
  private agentFrontmatterReader: AgentFrontmatterReader;
  private agentRegistry: AgentRegistry;

  constructor({
    messageFlushDelay = 1000,
    messageHandleDelay = 100,
    uptimeReportingInterval = 5000,
    runtime,
    retryConfig = DEFAULT_RETRY_CONFIG,
    mcpConfigPath,
    agentRegistry = defaultRegistry,
  }: {
    messageFlushDelay?: number;
    messageHandleDelay?: number;
    uptimeReportingInterval?: number;
    runtime: IDaemonRuntime;
    retryConfig?: RetryConfig;
    mcpConfigPath?: string;
    agentRegistry?: AgentRegistry;
  }) {
    this.startTime = performance.now();
    this.runtime = runtime;
    this.messageHandleDelay = messageHandleDelay;
    this.messageFlushDelay = messageFlushDelay;
    this.uptimeReportingInterval = uptimeReportingInterval;
    this.retryBackoff = new RetryBackoff(retryConfig);
    this.mcpConfigPath = mcpConfigPath;
    this.agentFrontmatterReader = new AgentFrontmatterReader(runtime);
    this.agentRegistry = agentRegistry;
  }

  /** Initialize and start the daemon */
  async start(): Promise<void> {
    this.runtime.logger.info("Starting Fennec Daemon...");
    this.runtime.logger.info("Daemon version", { version: DAEMON_VERSION });
    this.runtime.logger.info("Server URL configured", {
      url: this.runtime.url,
    });
    this.runtime.logger.info("Unix socket configured", {
      unixSocketPath: this.runtime.unixSocketPath,
    });

    await this.agentFrontmatterReader.loadAgents();

    await this.runtime.listenToUnixSocket(
      this.handleUnixSocketMessage.bind(this),
    );
    this.runtime.logger.info(
      "Daemon started successfully, waiting for messages...",
    );

    this.uptimeReportingTimer = setInterval(() => {
      const uptime = Math.round((performance.now() - this.startTime) / 1000);
      this.runtime.logger.info("Daemon Heartbeat", { uptime: `${uptime}s` });
    }, this.uptimeReportingInterval);

    this.runtime.onTeardown(this.teardown.bind(this));
  }

  /** Gracefully stop the daemon */
  async stop(): Promise<void> {
    await this.teardown();
  }

  private getCurrentTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "UTC";
    }
  }

  private async handleUnixSocketMessage(message: string): Promise<void> {
    let parsedMessage: DaemonMessage | null = null;
    try {
      this.runtime.logger.info("Received unix socket message", { message });
      const jsonObj = JSON.parse(message);
      parsedMessage = DaemonMessageSchema.parse(jsonObj);
    } catch (error) {
      this.runtime.logger.error("Failed to parse unix socket message", {
        error: formatError(error),
      });
      throw error;
    }

    if (!parsedMessage) {
      throw new Error("Failed to parse unix socket message");
    }

    setTimeout(() => {
      switch (parsedMessage.type) {
        case "kill": {
          this.killAllActiveProcesses();
          if (process.env.NODE_ENV !== "test") {
            process.exit(0);
          }
          break;
        }
        case "stop": {
          this.runtime.logger.info("Stop message received", {
            threadChatId: parsedMessage.threadChatId,
          });
          const durationMs = this.getProcessDurationMs(
            parsedMessage.threadChatId,
          );
          const processToStop = this.activeProcesses.get(
            parsedMessage.threadChatId,
          );
          if (processToStop) {
            this.updateActiveProcessState(parsedMessage.threadChatId, {
              isStopping: true,
            });
            this.killActiveProcess(parsedMessage.threadChatId);
          }
          this.addMessageToBuffer({
            agent: null,
            message: {
              type: "custom-stop",
              session_id: null,
              duration_ms: durationMs,
            },
            threadId: parsedMessage.threadId,
            threadChatId: parsedMessage.threadChatId,
            token: parsedMessage.token,
          });
          this.flushMessageBuffer();
          break;
        }
        case "ping": {
          this.runtime.logger.info("Ping message received");
          break;
        }
        case "claude": {
          this.runCommand(parsedMessage).catch((error) => {
            this.runtime.logger.error("Failed to run command", {
              error: formatError(error),
            });
          });
          break;
        }
        default: {
          const _exhaustiveCheck: never = parsedMessage;
          this.runtime.logger.error("Unknown message type", {
            msg: _exhaustiveCheck,
          });
          break;
        }
      }
    }, this.messageHandleDelay);
  }

  /** Kill a specific active process by threadChatId */
  killActiveProcess(threadChatId: string): void {
    const activeProcessState = this.activeProcesses.get(threadChatId);
    if (!activeProcessState) return;

    const processId = activeProcessState.processId;
    if (processId) {
      this.runtime.logger.info("Killing active process", {
        pid: processId,
        threadChatId,
      });
      killProcessGroup(this.runtime, processId);
    }
    if (activeProcessState.pollInterval) {
      clearInterval(activeProcessState.pollInterval);
    }
    const adapter = this.agentRegistry.get(activeProcessState.agentType);
    if (adapter?.onProcessKilled) {
      // Fire-and-forget: cleanup is best-effort during kill
      Promise.resolve(
        adapter.onProcessKilled(this.runtime, activeProcessState.sessionId),
      ).catch((err) => {
        this.runtime.logger.error("Adapter onProcessKilled error", {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }
    this.activeProcesses.delete(threadChatId);
  }

  private killAllActiveProcesses(): void {
    for (const threadChatId of this.activeProcesses.keys()) {
      this.killActiveProcess(threadChatId);
    }
  }

  /** Map AIAgent values to AgentType for adapter lookup */
  private resolveAgentType(agent: string): AgentType {
    // Map legacy "claudeCode" to "claude" adapter type
    if (agent === "claudeCode") return "claude";
    return agent as AgentType;
  }

  private async runCommand(input: DaemonMessageClaude): Promise<void> {
    this.killActiveProcess(input.threadChatId);

    const agentType = this.resolveAgentType(input.agent);

    const newProcessState: ActiveProcessState = {
      processId: null,
      agent: input.agent,
      agentType,
      sessionId: null,
      startTime: Date.now(),
      stderr: [],
      isStopping: false,
      isCompleted: false,
      isWorking: false,
      threadId: input.threadId,
      threadChatId: input.threadChatId,
      token: input.token,
      pollInterval: null,
    };
    this.activeProcesses.set(input.threadChatId, newProcessState);

    const adapter = this.agentRegistry.get(agentType);
    if (!adapter) {
      this.runtime.logger.error("No adapter registered for agent type", {
        agentType,
        registered: this.agentRegistry.listRegistered(),
      });
      throw new Error(`No adapter registered for agent type: ${agentType}`);
    }

    await this.runAgentCommand(input, adapter);
  }

  private onProcessStderr = (
    agent: string,
    line: string,
    threadChatId: string,
  ) => {
    this.runtime.logger.error(`${agent} stderr`, { line, threadChatId });
    const state = this.activeProcesses.get(threadChatId);
    if (state) {
      state.stderr.push(line);
      if (state.stderr.length > 20) state.stderr.shift();
    }
  };

  private getProcessErrorInfo = (threadChatId: string): string | undefined => {
    const state = this.activeProcesses.get(threadChatId);
    if (state?.stderr.length) return state.stderr.join("\n");
    return undefined;
  };

  private getProcessDurationMs = (threadChatId: string): number => {
    const state = this.activeProcesses.get(threadChatId);
    if (state?.startTime) return Math.round(Date.now() - state.startTime);
    return 0;
  };

  private updateActiveProcessState = (
    threadChatId: string,
    update: Partial<
      Pick<
        ActiveProcessState,
        | "processId"
        | "sessionId"
        | "isWorking"
        | "isStopping"
        | "isCompleted"
        | "pollInterval"
      >
    >,
  ) => {
    const state = this.activeProcesses.get(threadChatId);
    if (!state) return;
    this.activeProcesses.set(threadChatId, { ...state, ...update });
  };

  private handleProcessClose = ({
    agent,
    processId,
    exitCode,
    threadChatId,
  }: {
    agent: string;
    processId: number | undefined;
    exitCode: number | null;
    threadChatId: string;
  }) => {
    this.runtime.logger.info(`${agent} command finished`, {
      exitCode,
      processId,
      threadChatId,
    });
    const activeState = this.activeProcesses.get(threadChatId);
    if (!activeState || activeState.processId !== processId) return;

    if (exitCode !== 0 && !activeState.isStopping && !activeState.isCompleted) {
      this.addMessageToBuffer({
        agent: activeState.agent,
        message: {
          type: "custom-error",
          session_id: null,
          duration_ms: this.getProcessDurationMs(threadChatId),
          error_info: this.getProcessErrorInfo(threadChatId),
        },
        threadId: activeState.threadId,
        threadChatId: activeState.threadChatId,
        token: activeState.token,
      });
    }

    this.activeProcesses.delete(threadChatId);
  };

  /** Spawn an agent CLI process with watchdog and message handling */
  private async spawnAgentProcess({
    agentName,
    command,
    env,
    input,
    onStdoutLine,
  }: {
    agentName: string;
    input: DaemonMessageClaude;
    command: string;
    env?: Record<string, string | undefined>;
    onStdoutLine: (line: string) => void;
  }): Promise<void> {
    this.runtime.logger.info("Spawning agent process", { agentName, command });

    return tracer.startActiveSpan("daemon.spawn", async (span) => {
      span.setAttribute("fennec.agent.type", agentName);
      span.setAttribute("fennec.thread.id", input.threadId);

      const result = await new Promise<void>((resolve) => {
        const watchdogTimeoutMs = (() => {
          if (process.env.IDLE_TIMEOUT_MS) {
            const n = Number(process.env.IDLE_TIMEOUT_MS);
            if (Number.isFinite(n) && n > 0) return n;
          }
          return 15 * 60 * 1000; // default 15 minutes
        })();

        let spawnedProcessId: number | undefined;
        const watchdog = createIdleWatchdog({
          timeoutMs: watchdogTimeoutMs,
          logger: this.runtime.logger,
          onTimeout: async () => {
            const durationMs = this.getProcessDurationMs(input.threadChatId);
            this.runtime.logger.warn("Idle timeout reached, killing process", {
              agentName,
              processId: spawnedProcessId,
              watchdogTimeoutMs,
            });
            this.addMessageToBuffer({
              agent: input.agent,
              message: {
                type: "result",
                subtype: "success",
                total_cost_usd: 0,
                duration_ms: durationMs,
                duration_api_ms: durationMs,
                is_error: true,
                num_turns: 1,
                result: `${agentName} error: no output for ${watchdogTimeoutMs / 1000}s; process killed`,
                session_id:
                  this.activeProcesses.get(input.threadChatId)?.sessionId ?? "",
              },
              threadId: input.threadId,
              threadChatId: input.threadChatId,
              token: input.token,
            });
            this.killActiveProcess(input.threadChatId);
            await this.flushMessageBuffer();
          },
        });

        const { processId, pollInterval } = this.runtime.spawnCommandLine(
          command,
          {
            env: {
              ...process.env,
              ...env,
              FENNEC_DAEMON_TOKEN: input.token,
            },
            onStdoutLine: (line) => {
              if (line) {
                watchdog.reset();
                onStdoutLine(line);
              }
            },
            onStderr: (line) => {
              watchdog.reset();
              this.onProcessStderr(agentName, line, input.threadChatId);
            },
            onError: (error: Error) => {
              this.runtime.logger.error("Agent command error", {
                processId,
                error: formatError(error),
              });
            },
            onClose: (code) => {
              watchdog.clear();
              this.handleProcessClose({
                agent: agentName,
                exitCode: code,
                processId,
                threadChatId: input.threadChatId,
              });
              this.flushMessageBuffer();
              resolve();
            },
          },
        );

        this.runtime.logger.info("Spawned agent process", {
          agentName,
          processId,
        });
        if (processId) {
          spawnedProcessId = processId;
          this.updateActiveProcessState(input.threadChatId, {
            processId,
            pollInterval,
          });
          watchdog.reset();
        }
      });

      span.setStatus({ code: 1 /* OK */ });
      span.end();
      return result;
    });
  }

  private async runAgentCommand(
    input: DaemonMessageClaude,
    adapter: import("./adapter.types.js").IAgentAdapter,
  ): Promise<void> {
    return withSpan("daemon.stream", async () => {
      // Allow adapter to do pre-spawn cleanup (e.g. fix session logs)
      if (adapter.onProcessKilled && input.sessionId) {
        await adapter.onProcessKilled(this.runtime, input.sessionId);
      }

      const command = await adapter.buildCommand({
        runtime: this.runtime,
        prompt: input.prompt,
        sessionId: input.sessionId,
        model: input.model,
        mcpConfigPath: this.mcpConfigPath ?? null,
        permissionMode: input.permissionMode,
        systemPrompt: input.systemPrompt,
      });

      const adapterEnv = adapter.getEnvVars(this.runtime);

      return this.spawnAgentProcess({
        agentName: adapter.agentType,
        input,
        command,
        env: adapterEnv,
        onStdoutLine: (line) => {
          const outputMessage = adapter.parseOutput(line);
          if (!outputMessage) {
            this.runtime.logger.error("Failed to parse agent output line", {
              line,
              agentType: adapter.agentType,
            });
            return;
          }
          const sessionId = outputMessage.session_id as string | undefined;
          if (sessionId) {
            const isInit =
              outputMessage.type === "system" &&
              (outputMessage as Record<string, unknown>).subtype === "init";
            if (isInit) {
              this.runtime.logger.info("Captured session_id from init event", {
                sessionId,
                threadChatId: input.threadChatId,
              });
            }
            this.updateActiveProcessState(input.threadChatId, {
              sessionId,
              isWorking: true,
            });
          }
          if (outputMessage.type === "result") {
            this.updateActiveProcessState(input.threadChatId, {
              isCompleted: true,
            });
          }
          this.addMessageToBuffer({
            agent: "claudeCode",
            message: outputMessage as import("./shared.js").ClaudeMessage,
            threadId: input.threadId,
            threadChatId: input.threadChatId,
            token: input.token,
          });
        },
      });
    });
  }

  private processMessagesForSending(
    entries: MessageBufferEntry[],
  ): MessageBufferEntry[] {
    // Enrich Claude messages with agent metadata
    if (entries.find((e) => e.agent === "claudeCode")) {
      return entries.map((entry) => {
        if (
          entry.agent === "claudeCode" &&
          entry.message.type === "assistant"
        ) {
          const message = entry.message.message;
          if ("content" in message && Array.isArray(message.content)) {
            for (const content of message.content as Record<
              string,
              unknown
            >[]) {
              if (
                content.type === "tool_use" &&
                content.name === "Task" &&
                "input" in content
              ) {
                const taskInput = content.input as Record<string, unknown>;
                if (taskInput.subagent_type) {
                  const agentProps =
                    this.agentFrontmatterReader.getAgentProperties(
                      taskInput.subagent_type as string,
                    );
                  if (agentProps?.color) {
                    taskInput._agent_color = agentProps.color;
                  }
                }
              }
            }
          }
        }
        return entry;
      });
    }
    return entries;
  }

  /** Add a message to the buffer and trigger debounced sending */
  private addMessageToBuffer(entry: MessageBufferEntry): void {
    this.messageBuffer.push(entry);

    if (this.isFlushInProgress) {
      this.pendingFlushRequired = true;
      return;
    }

    if (this.messageFlushTimer) {
      clearTimeout(this.messageFlushTimer);
    }
    this.messageFlushTimer = setTimeout(() => {
      this.flushMessageBuffer();
    }, this.messageFlushDelay);
  }

  /** Send all buffered messages to the API */
  private async flushMessageBuffer(): Promise<void> {
    return withSpan("daemon.deliver", () => this._flushMessageBufferInner());
  }

  private async _flushMessageBufferInner(): Promise<void> {
    if (this.isFlushInProgress) {
      this.pendingFlushRequired = true;
      return;
    }

    if (this.messageBuffer.length === 0) return;

    this.isFlushInProgress = true;
    this.pendingFlushRequired = false;

    if (this.messageFlushTimer) {
      clearTimeout(this.messageFlushTimer);
      this.messageFlushTimer = null;
    }

    const bufferCopy = [...this.messageBuffer];
    this.messageBuffer = [];

    // Group messages by threadChatId
    const groupsOrdered: Array<{
      threadChatId: string;
      entries: MessageBufferEntry[];
    }> = [];
    const groupMap = new Map<string, MessageBufferEntry[]>();

    for (const entry of bufferCopy) {
      let group = groupMap.get(entry.threadChatId);
      if (!group) {
        group = [];
        groupMap.set(entry.threadChatId, group);
        groupsOrdered.push({
          threadChatId: entry.threadChatId,
          entries: group,
        });
      }
      group.push(entry);
    }

    const handledEntries = new Set<MessageBufferEntry>();
    let hasFailure = false;
    const timezone = this.getCurrentTimezone();

    for (const group of groupsOrdered) {
      const processedEntries = this.processMessagesForSending(group.entries);
      if (processedEntries.length === 0) {
        for (const entry of group.entries) handledEntries.add(entry);
        continue;
      }

      const lastEntry = processedEntries[processedEntries.length - 1]!;
      const payload: DaemonEventAPIBody = {
        messages: processedEntries.map((e) => e.message),
        timezone,
        threadId: lastEntry.threadId,
        threadChatId: lastEntry.threadChatId,
      };

      try {
        await this.runtime.serverPost(payload, lastEntry.token);
        this.runtime.logger.info("Messages sent successfully", {
          messageCount: processedEntries.length,
        });
        for (const entry of group.entries) handledEntries.add(entry);
      } catch (error) {
        hasFailure = true;
        this.retryBackoff.increment();

        const remainingEntries = bufferCopy.filter(
          (entry) => !handledEntries.has(entry),
        );
        this.messageBuffer = [...remainingEntries, ...this.messageBuffer];

        const retryInOrNull = this.retryBackoff.retryIn();
        if (retryInOrNull === null) {
          this.runtime.logger.error("Max retries reached", {
            error: formatError(error),
            attempt: this.retryBackoff.retryAttempt,
          });
        } else {
          this.runtime.logger.error("API call failed, will retry", {
            error: formatError(error),
            retryIn: retryInOrNull,
            attempt: this.retryBackoff.retryAttempt,
          });
          this.pendingFlushRequired = true;
        }
        break;
      }
    }

    if (!hasFailure && handledEntries.size > 0) {
      this.retryBackoff.reset();
    }

    this.isFlushInProgress = false;

    if (this.pendingFlushRequired && this.messageBuffer.length > 0) {
      const retryInOrNull = this.retryBackoff.retryIn();
      const delay = retryInOrNull ?? this.messageFlushDelay;
      this.messageFlushTimer = setTimeout(() => {
        this.flushMessageBuffer();
      }, delay);
    }
  }

  private async teardown(): Promise<void> {
    this.killAllActiveProcesses();
    await this.flushMessageBuffer();
    // Clean up timers — no need to send a self-kill message via the socket
    // as that creates a recursive loop. The runtime teardown handles process exit.
    if (this.uptimeReportingTimer) clearInterval(this.uptimeReportingTimer);
    if (this.messageFlushTimer) clearTimeout(this.messageFlushTimer);
  }
}
