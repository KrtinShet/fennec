import { spawn as cpSpawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import type {
  AgentPlugin,
  AgentSession,
  AgentHandle,
  AgentLaunchCommand,
  ActivityState,
  RuntimePlugin,
  RuntimeHandle,
  PluginManifest,
  PluginModule,
} from "@fennec/core";
import { type PluginLogger, noopLogger } from "@fennec/shared";
import { parseChunk, type ParsedMessage } from "./parser.js";

export {
  parseLine,
  parseChunk,
  type ParsedMessage,
  type ParsedMessageType,
  type CostInfo,
  type SessionInfo,
} from "./parser.js";

// Re-export logger type for consumers
export type { PluginLogger } from "@fennec/shared";

// --- Configuration ---

export interface ClaudeCodeConfig {
  /** Path to claude CLI binary. Defaults to "claude". */
  cliBin?: string;
  /** Timeout (ms) before marking agent as "stuck". Default 5min. */
  stuckTimeout?: number;
  /** Timeout (ms) for SIGKILL after SIGTERM. Default 10s. */
  killGracePeriod?: number;
  /** Extra CLI args passed to every spawn. */
  extraArgs?: string[];
  /** Optional structured logger. Defaults to noop (silent). */
  log?: PluginLogger;
}

const DEFAULT_STUCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
const DEFAULT_KILL_GRACE = 10 * 1000; // 10 seconds

// --- Internal state per running process ---

interface ProcessState {
  proc: ChildProcess;
  sessionId: string;
  lastOutputAt: number;
  exited: boolean;
  exitCode: number | null;
  buffer: string;
  messages: ParsedMessage[];
  emitter: EventEmitter;
}

// --- Internal state for runtime-attached sessions ---

interface RuntimeAttachment {
  sessionId: string;
  runtimePlugin: RuntimePlugin;
  runtimeHandle: RuntimeHandle;
  lastOutputAt: number;
  exited: boolean;
  exitCode: number | null;
  buffer: string;
  messages: ParsedMessage[];
  emitter: EventEmitter;
  /** Unsubscribe functions for runtime callbacks */
  unsubOutput?: () => void;
  unsubExit?: () => void;
}

// --- Extended plugin interface ---

export type ClaudeCodePlugin = AgentPlugin & {
  /** Get all accumulated messages for a session. */
  getMessages(sessionId: string): ParsedMessage[];
  /**
   * Subscribe to real-time parsed events for a session.
   * Callback fires for each ParsedMessage as it arrives.
   * Returns an unsubscribe function.
   */
  onEvent(sessionId: string, callback: (msg: ParsedMessage) => void): () => void;
  /**
   * Attach to an externally-managed runtime process.
   * Subscribes to runtime output/exit events and pipes through the NDJSON parser.
   * Allows getMessages(), onEvent(), and getActivity() to work with runtime-managed processes.
   */
  attachToRuntime(sessionId: string, runtimePlugin: RuntimePlugin, runtimeHandle: RuntimeHandle): void;
  /**
   * Spawn with stdin kept open for multi-turn interaction via send().
   * Call closeStdin() when done to let the process exit.
   */
  spawnInteractive(session: AgentSession): Promise<AgentHandle>;
  /** Explicitly close stdin for a session (signals "no more input"). */
  closeStdin(handle: AgentHandle): void;
};

// --- Clean env builder ---

function buildCleanEnv(): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k === "CLAUDECODE" || k.startsWith("CLAUDE_CODE_")) continue;
    env[k] = v;
  }
  return env;
}

// --- Plugin Implementation ---

function createPlugin(config: ClaudeCodeConfig = {}): ClaudeCodePlugin {
  const cliBin = config.cliBin ?? "claude";
  const stuckTimeout = config.stuckTimeout ?? DEFAULT_STUCK_TIMEOUT;
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const extraArgs = config.extraArgs ?? [];
  const log = config.log ?? noopLogger;

  const processes = new Map<string, ProcessState>();
  const runtimeAttachments = new Map<string, RuntimeAttachment>();

  function getState(handle: AgentHandle): ProcessState {
    const state = processes.get(handle.sessionId);
    if (!state) {
      throw new Error(`No running process for session ${handle.sessionId}`);
    }
    return state;
  }

  function processBuffer(state: Pick<ProcessState, "buffer" | "messages" | "emitter">, sessionId: string): void {
    const { messages, remainder } = parseChunk(state.buffer);
    state.buffer = remainder;
    if (messages.length > 0) {
      log.debug({ sessionId, lineCount: messages.length }, "processed NDJSON buffer batch");
    }
    for (const msg of messages) {
      state.messages.push(msg);
      state.emitter.emit("message", msg);
    }
  }

  // Shared spawn logic — closeStdinAfterPrompt controls single-turn vs interactive
  function doSpawn(session: AgentSession, closeStdinAfterPrompt: boolean): AgentHandle {
    const args: string[] = [
      "--print",
      "--output-format", "stream-json",
      "--input-format", "stream-json",
      "--verbose",
      "--include-partial-messages",
      "--dangerously-skip-permissions",
      ...extraArgs,
    ];

    log.info(
      { sessionId: session.sessionId, command: cliBin, args, cwd: session.workspacePath, interactive: !closeStdinAfterPrompt },
      "spawning claude agent process",
    );

    const proc = cpSpawn(cliBin, args, {
      cwd: session.workspacePath,
      stdio: ["pipe", "pipe", "pipe"],
      env: buildCleanEnv(),
    });

    const state: ProcessState = {
      proc,
      sessionId: session.sessionId,
      lastOutputAt: Date.now(),
      exited: false,
      exitCode: null,
      buffer: "",
      messages: [],
      emitter: new EventEmitter(),
    };

    processes.set(session.sessionId, state);

    log.info(
      { sessionId: session.sessionId, pid: proc.pid },
      "agent process spawned",
    );

    // Send initial prompt via stdin (required for --input-format stream-json)
    const initMsg = JSON.stringify({
      type: "user",
      message: { role: "user", content: session.context },
    });
    proc.stdin?.write(initMsg + "\n");
    log.debug({ sessionId: session.sessionId }, "initial prompt sent via stdin");

    if (closeStdinAfterPrompt) {
      // Single-turn: close stdin so the process exits after responding.
      proc.stdin?.end();
      log.debug({ sessionId: session.sessionId }, "stdin closed (single-turn mode)");
    }
    // Interactive: stdin stays open for send() calls. Call closeStdin() when done.

    // Stream stdout — parse NDJSON
    proc.stdout?.on("data", (chunk: Buffer) => {
      state.lastOutputAt = Date.now();
      state.buffer += chunk.toString();
      processBuffer(state, session.sessionId);
    });

    // Stream stderr — treat as system messages
    proc.stderr?.on("data", (chunk: Buffer) => {
      state.lastOutputAt = Date.now();
      const text = chunk.toString().trim();
      if (text) {
        const msg: ParsedMessage = { type: "system", content: text, raw: text };
        state.messages.push(msg);
        state.emitter.emit("message", msg);
      }
    });

    proc.on("exit", (code) => {
      state.exited = true;
      state.exitCode = code;
      log.info({ sessionId: session.sessionId, pid: proc.pid, exitCode: code }, "agent process exited");
      // Flush remaining buffer
      if (state.buffer.trim()) {
        state.buffer += "\n";
        processBuffer(state, session.sessionId);
      }
    });

    proc.on("error", (err) => {
      state.exited = true;
      state.exitCode = -1;
      log.error({ sessionId: session.sessionId, error: err.message }, "agent process error");
      const msg: ParsedMessage = {
        type: "system",
        content: `Process error: ${err.message}`,
        raw: err.message,
      };
      state.messages.push(msg);
      state.emitter.emit("message", msg);
    });

    return { sessionId: session.sessionId, pid: proc.pid };
  }

  const plugin: ClaudeCodePlugin = {
    getLaunchCommand(session: AgentSession): AgentLaunchCommand {
      const args: string[] = [
        "--print",
        "--output-format", "stream-json",
        "--input-format", "stream-json",
        "--verbose",
        "--include-partial-messages",
        "--dangerously-skip-permissions",
        ...extraArgs,
      ];

      const initialStdin = JSON.stringify({
        type: "user",
        message: { role: "user", content: session.context },
      }) + "\n";

      return { command: cliBin, args, initialStdin };
    },

    getEnvironment(): Record<string, string> {
      const raw = buildCleanEnv();
      const env: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (v !== undefined) {
          env[k] = v;
        }
      }
      return env;
    },

    getMessages(sessionId: string): ParsedMessage[] {
      const procState = processes.get(sessionId);
      if (procState) {
        log.debug({ sessionId, messageCount: procState.messages.length }, "returning messages (process)");
        return [...procState.messages];
      }
      const rtState = runtimeAttachments.get(sessionId);
      if (rtState) {
        log.debug({ sessionId, messageCount: rtState.messages.length }, "returning messages (runtime)");
        return [...rtState.messages];
      }
      return [];
    },

    onEvent(sessionId: string, callback: (msg: ParsedMessage) => void): () => void {
      const procState = processes.get(sessionId);
      const rtState = runtimeAttachments.get(sessionId);
      const emitter = procState?.emitter ?? rtState?.emitter;
      if (!emitter) {
        log.debug({ sessionId }, "onEvent called for unknown session, returning noop");
        return () => {};
      }
      log.debug({ sessionId }, "event subscriber added");
      const listener = (msg: ParsedMessage) => callback(msg);
      emitter.on("message", listener);
      return () => {
        emitter.off("message", listener);
        log.debug({ sessionId }, "event subscriber removed");
      };
    },

    attachToRuntime(sessionId: string, runtimePlugin: RuntimePlugin, runtimeHandle: RuntimeHandle): void {
      log.info(
        { sessionId, runtimeName: runtimeHandle.runtimeName, runtimeId: runtimeHandle.id },
        "attaching to runtime-managed process",
      );

      const attachment: RuntimeAttachment = {
        sessionId,
        runtimePlugin,
        runtimeHandle,
        lastOutputAt: Date.now(),
        exited: false,
        exitCode: null,
        buffer: "",
        messages: [],
        emitter: new EventEmitter(),
      };

      runtimeAttachments.set(sessionId, attachment);

      // Subscribe to stdout/stderr output
      if (runtimePlugin.onOutput) {
        attachment.unsubOutput = runtimePlugin.onOutput(runtimeHandle, (data: string, stream: "stdout" | "stderr") => {
          attachment.lastOutputAt = Date.now();
          if (stream === "stdout") {
            attachment.buffer += data;
            processBuffer(attachment, sessionId);
          } else {
            // stderr — treat as system messages
            const text = data.trim();
            if (text) {
              const msg: ParsedMessage = { type: "system", content: text, raw: text };
              attachment.messages.push(msg);
              attachment.emitter.emit("message", msg);
            }
          }
        });
        log.debug({ sessionId }, "subscribed to runtime output events");
      }

      // Subscribe to process exit
      if (runtimePlugin.onExit) {
        attachment.unsubExit = runtimePlugin.onExit(runtimeHandle, (code: number | null) => {
          attachment.exited = true;
          attachment.exitCode = code;
          log.info({ sessionId, exitCode: code }, "runtime-attached process exited");
          // Flush remaining buffer
          if (attachment.buffer.trim()) {
            attachment.buffer += "\n";
            processBuffer(attachment, sessionId);
          }
        });
        log.debug({ sessionId }, "subscribed to runtime exit events");
      }
    },

    async spawn(session: AgentSession): Promise<AgentHandle> {
      return doSpawn(session, true);
    },

    async spawnInteractive(session: AgentSession): Promise<AgentHandle> {
      return doSpawn(session, false);
    },

    closeStdin(handle: AgentHandle): void {
      const state = processes.get(handle.sessionId);
      if (state && !state.exited && state.proc.stdin?.writable) {
        state.proc.stdin.end();
        log.debug({ sessionId: handle.sessionId }, "stdin explicitly closed");
      }
    },

    async send(handle: AgentHandle, message: string): Promise<void> {
      // Check runtime attachment first
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        if (rtState.exited) {
          log.warn({ sessionId: handle.sessionId }, "attempted send to exited runtime session");
          throw new Error(`Process for session ${handle.sessionId} has already exited`);
        }
        const msg = JSON.stringify({
          type: "user",
          message: { role: "user", content: message },
        });
        log.debug({ sessionId: handle.sessionId, messageLength: message.length }, "sending message via runtime");
        await rtState.runtimePlugin.sendMessage(rtState.runtimeHandle, msg + "\n");
        return;
      }

      // Fall back to direct process
      const state = getState(handle);
      if (state.exited) {
        log.warn({ sessionId: handle.sessionId }, "attempted send to exited process");
        throw new Error(`Process for session ${handle.sessionId} has already exited`);
      }
      if (!state.proc.stdin?.writable) {
        log.warn({ sessionId: handle.sessionId }, "stdin not writable");
        throw new Error(`stdin not writable for session ${handle.sessionId}`);
      }
      // Format as stream-json user message
      const msg = JSON.stringify({
        type: "user",
        message: { role: "user", content: message },
      });
      log.debug({ sessionId: handle.sessionId, messageLength: message.length }, "sending message via stdin");
      state.proc.stdin.write(msg + "\n");
    },

    async getActivity(handle: AgentHandle): Promise<ActivityState> {
      // Check runtime attachment first
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        if (rtState.exited) {
          log.debug({ sessionId: handle.sessionId, state: "exited" }, "activity check (runtime)");
          return "exited";
        }
        const elapsed = Date.now() - rtState.lastOutputAt;
        if (elapsed > stuckTimeout) {
          log.warn({ sessionId: handle.sessionId, elapsedMs: elapsed, stuckTimeout }, "agent appears stuck (runtime)");
          return "stuck";
        }
        const activity: ActivityState = elapsed < 30_000 ? "active" : "idle";
        log.debug({ sessionId: handle.sessionId, state: activity, elapsedMs: elapsed }, "activity check (runtime)");
        return activity;
      }

      // Fall back to direct process
      const state = processes.get(handle.sessionId);
      if (!state) return "exited";
      if (state.exited) {
        log.debug({ sessionId: handle.sessionId, state: "exited" }, "activity check (process)");
        return "exited";
      }

      const elapsed = Date.now() - state.lastOutputAt;
      if (elapsed > stuckTimeout) {
        log.warn({ sessionId: handle.sessionId, elapsedMs: elapsed, stuckTimeout }, "agent appears stuck (process)");
        return "stuck";
      }
      const activity: ActivityState = elapsed < 30_000 ? "active" : "idle";
      log.debug({ sessionId: handle.sessionId, state: activity, elapsedMs: elapsed }, "activity check (process)");
      return activity;
    },

    async kill(handle: AgentHandle): Promise<void> {
      // Check runtime attachment first
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        log.info({ sessionId: handle.sessionId }, "killing runtime-attached session");
        rtState.unsubOutput?.();
        rtState.unsubExit?.();
        rtState.emitter.removeAllListeners();
        runtimeAttachments.delete(handle.sessionId);
        log.debug({ sessionId: handle.sessionId }, "runtime attachment cleaned up");
        return;
      }

      // Fall back to direct process
      const state = processes.get(handle.sessionId);
      if (!state || state.exited) {
        if (state) {
          state.emitter.removeAllListeners();
          processes.delete(handle.sessionId);
        }
        log.debug({ sessionId: handle.sessionId }, "kill called on already-exited or unknown session");
        return;
      }

      const pid = state.proc.pid;
      log.info({ sessionId: handle.sessionId, pid }, "sending SIGTERM to agent process");
      state.proc.kill("SIGTERM");

      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (!state.exited) {
            log.warn({ sessionId: handle.sessionId, pid, gracePeriodMs: killGracePeriod }, "SIGTERM timed out, escalating to SIGKILL");
            state.proc.kill("SIGKILL");
          }
          resolve();
        }, killGracePeriod);

        if (state.exited) {
          clearTimeout(timer);
          resolve();
        } else {
          state.proc.once("exit", () => {
            clearTimeout(timer);
            log.info({ sessionId: handle.sessionId, pid, exitCode: state.exitCode }, "agent process terminated after SIGTERM");
            resolve();
          });
        }
      });

      state.emitter.removeAllListeners();
      processes.delete(handle.sessionId);
    },
  };

  return plugin;
}

// --- Plugin Module Export ---

export const manifest: PluginManifest = {
  name: "claude-code",
  slot: "agent",
  version: "0.2.0",
};

export function create(config: unknown): ClaudeCodePlugin {
  return createPlugin(config as ClaudeCodeConfig | undefined);
}

const pluginModule: PluginModule<AgentPlugin> = { manifest, create };
export default pluginModule;
