/**
 * ChatAgentManager — manages agent processes for chat threads.
 *
 * Spawns Claude Code CLI directly (rather than going through the agent plugin)
 * so we have direct access to stdout for real-time SSE streaming.
 * Uses the same CLI binary and args as the agent-claude-code plugin.
 */

import { spawn as cpSpawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { parseLine as defaultParseLine, type ParsedMessage } from "@fennec/agent-claude-code";
import type { ActivityState, RuntimePlugin, RuntimeHandle, AgentPlugin as CoreAgentPlugin, PluginLoader } from "@fennec/core";
import { resolvePlugins } from "../plugin-resolver.js";

/** Duck-typed agent plugin that may expose its own parser */
type AgentWithParser = CoreAgentPlugin & {
  parseLine?: (line: string) => ParsedMessage | null;
};
import type { AgentRegistry } from "../executor/task-executor.js";
import type { ChatStore, ChatThreadMode } from "../routes/chat.js";
import { getDepthPrompt, type ComplexityLevel } from "../classifier.js";

// SSE event types emitted to the client
export type ChatSSEEvent =
  | { type: "text_delta"; content: string; raw?: unknown }
  | { type: "tool_use_start"; toolName: string; toolCallId?: string; toolInput?: Record<string, unknown>; raw?: unknown }
  | { type: "tool_result"; content: string; toolCallId?: string; raw?: unknown }
  | { type: "status"; state: ActivityState }
  | { type: "done"; sessionId: string }
  | { type: "error"; message: string }
  | { type: "execution_start"; taskId: string; taskTitle?: string; sessionId: string }
  | { type: "execution_progress"; elapsed: number; state: ActivityState }
  | { type: "execution_complete"; taskId: string; summary: string };

interface ActiveSession {
  threadId: string;
  sessionId: string;
  mode: ChatThreadMode;
  pid: number | undefined;
  proc: ChildProcess | null; // null when using runtime plugin
  runtimeHandle?: RuntimeHandle; // set when spawned via runtime plugin
  emitter: EventEmitter;
  buffer: string;
  exited: boolean;
  exitCode: number | null;
  lastOutputAt: number;
  startedAt: number;
  assistantContent: string[]; // accumulate assistant text for final save
  taskId?: string; // linked task for execution agents
  taskTitle?: string;
  isExecution: boolean; // whether this is an execution agent (vs chat agent)
  toolCallCount: number; // track tool calls for summary
  filesModified: Set<string>; // track unique files modified
  runtimeUnsubOutput?: () => void; // cleanup for runtime output subscription
  runtimeUnsubExit?: () => void; // cleanup for runtime exit subscription
  /** Per-session parser — resolved from agent plugin or fallback to claude-code's */
  parseLine: (line: string) => ParsedMessage | null;
  /** Resolved agent plugin for this session */
  resolvedAgent?: CoreAgentPlugin;
  /** Resolved runtime plugin for this session */
  resolvedRuntime?: RuntimePlugin;
}

const STUCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const STALE_SESSION_TIMEOUT_MS = 5_000; // if process exits within 5s of resume, session is stale
const CLEANUP_DELAY_MS = 10_000; // delay cleanup after exit to let SSE subscribers drain
const MAX_CONTEXT_MESSAGES = 50;
const MAX_CONTEXT_CHARS = 32_000;

const PLANNING_MODE_PROMPT = `You are in PLANNING mode. You may: generate diagrams, write specifications, ask clarifying questions, analyze requirements, suggest architecture. You may NOT: create tasks, spawn execution agents, modify code, run commands. If the user asks you to build or implement, explain that they need to switch to Execution mode.`;

const EXECUTION_MODE_PROMPT = `You are in EXECUTION mode. You may: create ideas, proposals, and tasks via Fennec MCP tools. You may: spawn sub-agents for task execution. You may: analyze code, run commands, make changes. Confirm significant actions before proceeding.`;

/** Tool names that are restricted in planning mode */
const PLANNING_RESTRICTED_TOOLS = new Set([
  "fennec_create_task",
  "fennec_create_idea",
  "fennec_create_proposal",
  "fennec_execute_task",
  "fennec_update_task",
  "fennec_submit_proposal",
  "fennec_approve_proposal",
]);

export interface ChatAgentManagerConfig {
  cliBin?: string;
  extraArgs?: string[];
}

export class ChatAgentManager {
  private sessions = new Map<string, ActiveSession>(); // threadId -> session
  private cliBin: string;
  private extraArgs: string[];
  private defaultParseLine: (line: string) => ParsedMessage | null;

  constructor(
    private chatStore: ChatStore,
    config?: ChatAgentManagerConfig,
    private agentRegistry?: AgentRegistry,
    private runtimePlugin?: RuntimePlugin,
    private agentPlugin?: CoreAgentPlugin,
    private pluginLoader?: PluginLoader,
  ) {
    this.cliBin = config?.cliBin ?? "claude";
    this.extraArgs = config?.extraArgs ?? [];
    // Default parser from the default agent plugin or claude-code fallback
    this.defaultParseLine = (agentPlugin as AgentWithParser | undefined)?.parseLine ?? defaultParseLine;
  }

  /** Spawn an agent for a chat thread */
  async spawn(
    threadId: string,
    opts: {
      workspacePath: string;
      claudeSessionId?: string | null;
      mode?: ChatThreadMode;
      complexity?: ComplexityLevel;
      taskId?: string;
      taskTitle?: string;
      /** Per-spawn plugin overrides */
      agentPlugin?: string;
      runtimePlugin?: string;
      workspacePlugin?: string;
      /** Project config for fallback chain */
      projectConfig?: Record<string, unknown>;
    },
  ): Promise<{ sessionId: string }> {
    const mode = opts.mode ?? "planning";
    const complexity = opts.complexity;

    // Check if there's already an active agent for this thread
    const existing = this.sessions.get(threadId);
    if (existing && !existing.exited) {
      return { sessionId: existing.sessionId };
    }
    // Clean up exited session if any
    if (existing) {
      this.cleanup(threadId);
    }

    // Resolve plugins for this spawn (per-thread overrides > project defaults > daemon defaults)
    let sessionAgent = this.agentPlugin;
    let sessionRuntime = this.runtimePlugin;
    let sessionParseLine = this.defaultParseLine;

    if (this.pluginLoader && (opts.agentPlugin || opts.runtimePlugin || opts.workspacePlugin || opts.projectConfig)) {
      const resolved = resolvePlugins(
        this.pluginLoader,
        { agentPlugin: opts.agentPlugin, runtimePlugin: opts.runtimePlugin, workspacePlugin: opts.workspacePlugin },
        opts.projectConfig,
      );
      sessionAgent = resolved.agent;
      sessionRuntime = resolved.runtime;
      // Use resolved agent's parser if available
      sessionParseLine = (resolved.agent as AgentWithParser).parseLine ?? defaultParseLine;
    }

    // Build context from thread history with mode-specific system prompt
    const context = await this.buildContext(threadId, mode, complexity);

    const taskMeta = opts.taskId ? { taskId: opts.taskId, taskTitle: opts.taskTitle } : undefined;
    const pluginOverrides = { agent: sessionAgent, runtime: sessionRuntime, parseLine: sessionParseLine };

    // Try with --resume if we have a session ID
    if (opts.claudeSessionId) {
      const result = await this.spawnProcess(threadId, context, opts.workspacePath, opts.claudeSessionId, mode, taskMeta, pluginOverrides);

      // Wait briefly to detect stale session (quick exit = stale)
      const isStale = await this.waitForStaleCheck(threadId);
      if (isStale) {
        this.cleanup(threadId);
        // Fall back to fresh spawn without resume
        return this.spawnProcess(threadId, context, opts.workspacePath, null, mode, taskMeta, pluginOverrides);
      }

      return result;
    }

    // Fresh spawn (no resume)
    return this.spawnProcess(threadId, context, opts.workspacePath, null, mode, taskMeta, pluginOverrides);
  }

  /** Wait briefly after spawn to detect stale resume sessions */
  private waitForStaleCheck(threadId: string): Promise<boolean> {
    return new Promise((resolve) => {
      const session = this.sessions.get(threadId);
      if (!session) {
        resolve(true);
        return;
      }
      if (session.exited) {
        resolve(session.exitCode !== 0);
        return;
      }

      const timer = setTimeout(() => {
        // Process is still running after timeout — not stale
        if (session.proc) {
          session.proc.off("exit", onExit);
        } else if (session.runtimeHandle && (session.resolvedRuntime ?? this.runtimePlugin)?.onExit) {
          // Runtime path: can't easily remove a one-shot listener, but the
          // timer resolving false is correct — process is alive after timeout
        }
        resolve(false);
      }, STALE_SESSION_TIMEOUT_MS);

      const onExit = (code: number | null) => {
        clearTimeout(timer);
        // Non-zero exit within timeout = stale session
        resolve(code !== 0);
      };

      // For runtime-managed sessions, subscribe to exit events
      const staleRuntime = session.resolvedRuntime ?? this.runtimePlugin;
      if (session.runtimeHandle && staleRuntime?.onExit) {
        staleRuntime.onExit(session.runtimeHandle, (code) => {
          onExit(code);
        });
      } else if (session.proc) {
        session.proc.once("exit", onExit);
      } else {
        // No proc and no runtime — treat as stale
        clearTimeout(timer);
        resolve(true);
      }
    });
  }

  /** Spawn the actual CLI process and wire up event handlers */
  private async spawnProcess(
    threadId: string,
    context: string,
    workspacePath: string,
    resumeSessionId: string | null,
    mode: ChatThreadMode,
    taskMeta?: { taskId: string; taskTitle?: string },
    plugins?: { agent?: CoreAgentPlugin; runtime?: RuntimePlugin; parseLine: (line: string) => ParsedMessage | null },
  ): Promise<{ sessionId: string }> {
    const sessionId = resumeSessionId ?? randomUUID();

    const emitter = new EventEmitter();
    const session: ActiveSession = {
      threadId,
      sessionId,
      mode,
      pid: undefined,
      proc: null,
      emitter,
      buffer: "",
      exited: false,
      exitCode: null,
      lastOutputAt: Date.now(),
      startedAt: Date.now(),
      assistantContent: [],
      taskId: taskMeta?.taskId,
      taskTitle: taskMeta?.taskTitle,
      isExecution: !!taskMeta,
      toolCallCount: 0,
      filesModified: new Set<string>(),
      parseLine: plugins?.parseLine ?? this.defaultParseLine,
      resolvedAgent: plugins?.agent ?? this.agentPlugin,
      resolvedRuntime: plugins?.runtime ?? this.runtimePlugin,
    };

    this.sessions.set(threadId, session);

    // Use resolved plugins for this session
    const sessionRuntime = session.resolvedRuntime;
    const sessionAgent = session.resolvedAgent;

    // Try to use runtime plugin (new path) if available AND not resuming
    // (--resume requires passing args directly to the CLI, which the runtime supports)
    if (sessionRuntime && sessionAgent) {
      await this.spawnViaRuntime(session, context, workspacePath, resumeSessionId);
    } else {
      this.spawnDirect(session, context, workspacePath, resumeSessionId);
    }

    // Register with global agent registry for /api/agents visibility
    this.agentRegistry?.register({ sessionId, pid: session.pid });

    // Save spawn event as system message
    const spawnContent = taskMeta
      ? `Execution agent spawned for task: ${taskMeta.taskTitle ?? taskMeta.taskId}`
      : `Agent spawned (session: ${sessionId}${resumeSessionId ? ", resumed" : ""})`;

    await this.chatStore.createMessage({
      threadId,
      role: "system",
      content: spawnContent,
      metadata: { sessionId, pid: session.pid, resumed: !!resumeSessionId, taskId: taskMeta?.taskId },
    });

    // Emit execution_start for execution agents
    if (taskMeta) {
      session.emitter.emit("event", {
        type: "execution_start",
        taskId: taskMeta.taskId,
        taskTitle: taskMeta.taskTitle,
        sessionId,
      } satisfies ChatSSEEvent);
    }

    return { sessionId };
  }

  /** Spawn via runtime plugin — delegates process management to runtime */
  private async spawnViaRuntime(
    session: ActiveSession,
    context: string,
    workspacePath: string,
    resumeSessionId: string | null,
  ): Promise<void> {
    const rp = session.resolvedRuntime ?? this.runtimePlugin!;
    const ap = session.resolvedAgent ?? this.agentPlugin!;

    // Build launch command via agent plugin
    const agentSession = {
      sessionId: session.sessionId,
      taskId: session.taskId ?? session.threadId,
      workspacePath,
      context,
    };
    const launchCmd = ap.getLaunchCommand(agentSession);
    const env = ap.getEnvironment();

    // Append --resume if resuming
    const args = [...launchCmd.args];
    if (resumeSessionId) {
      args.push("--resume", resumeSessionId);
    }

    // Spawn via runtime
    const runtimeHandle = await rp.create({
      sessionId: session.sessionId,
      workspacePath,
      launchCommand: launchCmd.command,
      args,
      environment: env,
      closeStdin: false, // We'll send initial prompt then close
    });

    session.runtimeHandle = runtimeHandle;
    session.pid = runtimeHandle.data["pid"] as number | undefined;

    // Subscribe to stdout/stderr output for SSE streaming
    if (rp.onOutput) {
      session.runtimeUnsubOutput = rp.onOutput(runtimeHandle, (data: string, stream: "stdout" | "stderr") => {
        session.lastOutputAt = Date.now();
        if (stream === "stdout") {
          console.error(`[chat-agent stdout] ${data.substring(0, 200)}`);
          session.buffer += data;
          this.processBuffer(session);
        } else {
          const text = data.trim();
          if (text) {
            console.error(`[chat-agent stderr] ${text}`);
            session.emitter.emit("event", {
              type: "status",
              state: "active" as ActivityState,
            } satisfies ChatSSEEvent);
          }
        }
      });
    }

    // Subscribe to process exit
    if (rp.onExit) {
      session.runtimeUnsubExit = rp.onExit(runtimeHandle, (code: number | null) => {
        session.exited = true;
        session.exitCode = code;
        // Flush remaining buffer
        if (session.buffer.trim()) {
          session.buffer += "\n";
          this.processBuffer(session);
        }
        void this.onAgentExit(session.threadId);
      });
    }

    // Send initial prompt via stdin then close (--print mode)
    if (launchCmd.initialStdin) {
      await rp.sendMessage(runtimeHandle, launchCmd.initialStdin);
    }
    // Close stdin — Claude CLI blocks on open piped stdin in --print mode
    try {
      await rp.sendMessage(runtimeHandle, ""); // flush
    } catch {
      // stdin may already be closed
    }
    // For --print mode we need to close stdin. Runtime plugin doesn't expose
    // a closeStdin method directly, so we rely on the process finishing after
    // receiving the prompt. The runtime's destroy() handles cleanup if needed.
  }

  /** Spawn via direct child_process (legacy path) */
  private spawnDirect(
    session: ActiveSession,
    context: string,
    workspacePath: string,
    resumeSessionId: string | null,
  ): void {
    const args: string[] = [
      "--print",
      "--output-format",
      "stream-json",
      "--verbose",
      ...this.extraArgs,
    ];

    // Session continuity via --resume
    if (resumeSessionId) {
      args.push("--resume", resumeSessionId);
    }

    // Append context as the prompt
    args.push(context);

    // Strip all Claude Code env vars to avoid nested session detection
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
      if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
        delete env[key];
      }
    }

    const proc = cpSpawn(this.cliBin, args, {
      cwd: workspacePath,
      stdio: ["pipe", "pipe", "pipe"],
      env,
    });

    // Close stdin — Claude CLI blocks on open piped stdin.
    // For --print mode the prompt is passed as an arg, stdin is unused.
    proc.stdin?.end();

    session.proc = proc;
    session.pid = proc.pid;

    // Stream stdout — parse JSONL and emit SSE events
    proc.stdout?.on("data", (chunk: Buffer) => {
      session.lastOutputAt = Date.now();
      const text = chunk.toString();
      console.error(`[chat-agent stdout] ${text.substring(0, 200)}`);
      session.buffer += text;
      this.processBuffer(session);
    });

    // Stream stderr — log for debugging and emit status
    proc.stderr?.on("data", (chunk: Buffer) => {
      session.lastOutputAt = Date.now();
      const text = chunk.toString().trim();
      if (text) {
        console.error(`[chat-agent stderr] ${text}`);
        session.emitter.emit("event", {
          type: "status",
          state: "active" as ActivityState,
        } satisfies ChatSSEEvent);
      }
    });

    proc.on("exit", (code) => {
      session.exited = true;
      session.exitCode = code;
      // Flush remaining buffer
      if (session.buffer.trim()) {
        session.buffer += "\n";
        this.processBuffer(session);
      }
      void this.onAgentExit(session.threadId);
    });

    proc.on("error", (err) => {
      session.exited = true;
      session.exitCode = -1;
      session.emitter.emit("event", {
        type: "error",
        message: `Process error: ${err.message}`,
      } satisfies ChatSSEEvent);
      void this.onAgentExit(session.threadId);
    });
  }

  /** Subscribe to SSE events for a thread */
  subscribe(threadId: string, callback: (event: ChatSSEEvent) => void): () => void {
    const session = this.sessions.get(threadId);
    if (!session) {
      callback({ type: "error", message: "No active agent for this thread" });
      return () => {};
    }

    const listener = (event: ChatSSEEvent) => callback(event);
    session.emitter.on("event", listener);

    return () => {
      session.emitter.off("event", listener);
    };
  }

  /** Send a user message to the running agent.
   *  Since --print mode closes stdin, this kills the current agent
   *  and the caller should respawn with updated context.
   */
  async send(threadId: string, _message: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session) {
      throw new Error("No active agent for this thread");
    }
    if (session.exited) {
      throw new Error("Agent has exited — respawn to continue");
    }

    // Kill current agent; caller should respawn to include new message in context
    await this.kill(threadId);
  }

  /** Check if a thread has an active (or recently exited) session */
  getActiveSession(threadId: string): {
    sessionId: string;
    state: ActivityState;
    taskId?: string;
    taskTitle?: string;
    isExecution: boolean;
    elapsed: number;
    toolCallCount: number;
    filesModified: number;
  } | null {
    const session = this.sessions.get(threadId);
    if (!session) return null;

    // Don't clean up exited sessions here — let onAgentExit handle it with delay
    // Just report the state

    const sinceLastOutput = Date.now() - session.lastOutputAt;
    let state: ActivityState;
    if (session.exited) {
      state = "exited";
    } else if (sinceLastOutput > STUCK_TIMEOUT_MS) {
      state = "stuck";
    } else if (sinceLastOutput < 30_000) {
      state = "active";
    } else {
      state = "idle";
    }

    return {
      sessionId: session.sessionId,
      state,
      taskId: session.taskId,
      taskTitle: session.taskTitle,
      isExecution: session.isExecution,
      elapsed: Math.round((Date.now() - session.startedAt) / 1000),
      toolCallCount: session.toolCallCount,
      filesModified: session.filesModified.size,
    };
  }

  /** Kill the agent for a thread */
  async kill(threadId: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session || session.exited) {
      if (session) this.cleanup(threadId);
      return;
    }

    // Runtime-managed session — delegate kill to runtime plugin
    const killRuntime = session.resolvedRuntime ?? this.runtimePlugin;
    if (session.runtimeHandle && killRuntime) {
      await killRuntime.destroy(session.runtimeHandle);
    } else if (session.proc) {
      // Direct process — manual SIGTERM/SIGKILL
      session.proc.kill("SIGTERM");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (!session.exited && session.proc) {
            session.proc.kill("SIGKILL");
          }
          resolve();
        }, 10_000);

        if (session.exited) {
          clearTimeout(timer);
          resolve();
        } else {
          session.proc!.once("exit", () => {
            clearTimeout(timer);
            resolve();
          });
        }
      });
    }

    this.cleanup(threadId);
  }

  // --- Private methods ---

  private processBuffer(session: ActiveSession): void {
    const lines = session.buffer.split("\n");
    // Last element might be incomplete
    session.buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const parsed = session.parseLine(trimmed);
      if (!parsed) continue;
      this.emitParsedMessage(session, parsed);
    }
  }

  private emitParsedMessage(session: ActiveSession, msg: ParsedMessage): void {
    let event: ChatSSEEvent;

    switch (msg.type) {
      case "text_delta":
        // Real-time streaming delta from stream_event content_block_delta
        event = { type: "text_delta", content: msg.content, raw: msg.raw };
        break;

      case "assistant":
        // Consolidated assistant message — accumulate for final save
        session.assistantContent.push(msg.content);
        event = { type: "text_delta", content: msg.content, raw: msg.raw };
        break;

      case "tool_use": {
        const toolName = msg.toolName ?? "unknown";

        // Enforce planning mode restrictions
        if (session.mode === "planning" && PLANNING_RESTRICTED_TOOLS.has(toolName)) {
          event = {
            type: "error",
            message: `Tool "${toolName}" is not allowed in planning mode. Switch to execution mode to create entities or modify code.`,
          };
          break;
        }

        // Track execution metrics
        session.toolCallCount++;
        if (session.isExecution && msg.toolInput) {
          const filePath = msg.toolInput["file_path"] as string | undefined
            ?? msg.toolInput["path"] as string | undefined;
          if (filePath && (toolName === "edit" || toolName === "write" || toolName === "edit_file" || toolName === "write_file" || toolName === "create_file")) {
            session.filesModified.add(filePath);
          }
        }

        event = {
          type: "tool_use_start",
          toolName,
          toolCallId: msg.toolCallId,
          toolInput: msg.toolInput,
          raw: msg.raw,
        };
        break;
      }

      case "tool_result":
        event = { type: "tool_result", content: msg.content, toolCallId: msg.toolCallId, raw: msg.raw };
        break;

      case "result":
        // Final result event with cost data — skip emitting to SSE
        // (the "done" event handles session end signaling)
        return;

      case "system":
        event = { type: "status", state: "active" };
        break;

      default:
        // Unknown type — skip
        return;
    }

    session.emitter.emit("event", event);
  }

  private async buildContext(threadId: string, mode: ChatThreadMode, complexity?: ComplexityLevel): Promise<string> {
    const messages = await this.chatStore.listMessages(threadId, MAX_CONTEXT_MESSAGES);

    // Filter to user/assistant messages for context
    const relevant = (messages as Array<{ role: string; content: string }>).filter(
      (m) => m.role === "user" || m.role === "assistant",
    );

    // Mode-specific system prompt
    const modePrompt = mode === "execution" ? EXECUTION_MODE_PROMPT : PLANNING_MODE_PROMPT;

    // Depth-specific prompt addition (only in execution mode)
    const depthPrompt = mode === "execution" && complexity ? `\n\n${getDepthPrompt(complexity)}` : "";

    // Build context string, respecting char limit
    const parts: string[] = [];
    let totalChars = 0;

    // Work backwards from most recent
    for (let i = relevant.length - 1; i >= 0; i--) {
      const msg = relevant[i]!;
      const line = `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`;
      if (totalChars + line.length > MAX_CONTEXT_CHARS) break;
      parts.unshift(line);
      totalChars += line.length;
    }

    if (parts.length === 0) {
      return `${modePrompt}${depthPrompt}\n\nStart a new conversation. The user has initiated a chat thread.`;
    }

    return `${modePrompt}${depthPrompt}\n\nContinue the following conversation:\n\n${parts.join("\n\n")}`;
  }

  private async onAgentExit(threadId: string): Promise<void> {
    const session = this.sessions.get(threadId);
    if (!session) return;

    // Save accumulated assistant content as a message
    if (session.assistantContent.length > 0) {
      const fullContent = session.assistantContent.join("");
      if (fullContent.trim()) {
        await this.chatStore.createMessage({
          threadId,
          role: "assistant",
          content: fullContent,
          metadata: { sessionId: session.sessionId },
        });
      }
    }

    // Update thread with claude session ID for resume
    await this.chatStore.updateThread(threadId, {
      claudeSessionId: session.sessionId,
    });

    // Emit execution_complete for execution agents
    if (session.isExecution && session.taskId) {
      const elapsed = Math.round((Date.now() - session.startedAt) / 1000);
      const summary = `Files modified: ${session.filesModified.size}. Tool calls: ${session.toolCallCount}. Duration: ${elapsed}s.${session.exitCode !== 0 ? ` Exit code: ${session.exitCode}` : ""}`;
      session.emitter.emit("event", {
        type: "execution_complete",
        taskId: session.taskId,
        summary,
      } satisfies ChatSSEEvent);
    }

    // Emit done event — SSE subscribers need this to close their connections
    session.emitter.emit("event", {
      type: "done",
      sessionId: session.sessionId,
    } satisfies ChatSSEEvent);

    // Delay cleanup so SSE subscribers have time to receive the done event
    setTimeout(() => {
      this.cleanup(threadId);
    }, CLEANUP_DELAY_MS);
  }

  private cleanup(threadId: string): void {
    const session = this.sessions.get(threadId);
    if (!session) return;

    // Clean up runtime subscriptions
    session.runtimeUnsubOutput?.();
    session.runtimeUnsubExit?.();

    this.agentRegistry?.unregister(session.sessionId);
    session.emitter.removeAllListeners();
    this.sessions.delete(threadId);
  }
}
