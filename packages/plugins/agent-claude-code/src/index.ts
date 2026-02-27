import { spawn as cpSpawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import type {
  AgentPlugin,
  AgentSession,
  AgentHandle,
  ActivityState,
  PluginManifest,
  PluginModule,
} from "@fennec/core";
import { parseChunk, type ParsedMessage } from "./parser.js";

export {
  parseLine,
  parseChunk,
  type ParsedMessage,
  type ParsedMessageType,
  type CostInfo,
  type SessionInfo,
} from "./parser.js";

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

  const processes = new Map<string, ProcessState>();

  function getState(handle: AgentHandle): ProcessState {
    const state = processes.get(handle.sessionId);
    if (!state) {
      throw new Error(`No running process for session ${handle.sessionId}`);
    }
    return state;
  }

  function processBuffer(state: ProcessState): void {
    const { messages, remainder } = parseChunk(state.buffer);
    state.buffer = remainder;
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

    // Send initial prompt via stdin (required for --input-format stream-json)
    const initMsg = JSON.stringify({
      type: "user",
      message: { role: "user", content: session.context },
    });
    proc.stdin?.write(initMsg + "\n");

    if (closeStdinAfterPrompt) {
      // Single-turn: close stdin so the process exits after responding.
      proc.stdin?.end();
    }
    // Interactive: stdin stays open for send() calls. Call closeStdin() when done.

    // Stream stdout — parse NDJSON
    proc.stdout?.on("data", (chunk: Buffer) => {
      state.lastOutputAt = Date.now();
      state.buffer += chunk.toString();
      processBuffer(state);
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
      // Flush remaining buffer
      if (state.buffer.trim()) {
        state.buffer += "\n";
        processBuffer(state);
      }
    });

    proc.on("error", (err) => {
      state.exited = true;
      state.exitCode = -1;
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
    getMessages(sessionId: string): ParsedMessage[] {
      const state = processes.get(sessionId);
      if (!state) return [];
      return [...state.messages];
    },

    onEvent(sessionId: string, callback: (msg: ParsedMessage) => void): () => void {
      const state = processes.get(sessionId);
      if (!state) return () => {};
      const listener = (msg: ParsedMessage) => callback(msg);
      state.emitter.on("message", listener);
      return () => { state.emitter.off("message", listener); };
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
      }
    },

    async send(handle: AgentHandle, message: string): Promise<void> {
      const state = getState(handle);
      if (state.exited) {
        throw new Error(`Process for session ${handle.sessionId} has already exited`);
      }
      if (!state.proc.stdin?.writable) {
        throw new Error(`stdin not writable for session ${handle.sessionId}`);
      }
      // Format as stream-json user message
      const msg = JSON.stringify({
        type: "user",
        message: { role: "user", content: message },
      });
      state.proc.stdin.write(msg + "\n");
    },

    async getActivity(handle: AgentHandle): Promise<ActivityState> {
      const state = processes.get(handle.sessionId);
      if (!state) return "exited";
      if (state.exited) return "exited";

      const elapsed = Date.now() - state.lastOutputAt;
      if (elapsed > stuckTimeout) return "stuck";
      if (elapsed < 30_000) return "active";
      return "idle";
    },

    async kill(handle: AgentHandle): Promise<void> {
      const state = processes.get(handle.sessionId);
      if (!state || state.exited) {
        if (state) {
          state.emitter.removeAllListeners();
          processes.delete(handle.sessionId);
        }
        return;
      }

      state.proc.kill("SIGTERM");

      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (!state.exited) {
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
