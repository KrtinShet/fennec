import { spawn as cpSpawn, type ChildProcess } from "node:child_process";
import type {
  AgentPlugin,
  AgentSession,
  AgentHandle,
  ActivityState,
  PluginManifest,
  PluginModule,
} from "@fennec/core";
import { parseChunk, type ParsedMessage } from "./parser.js";

export { parseLine, parseChunk, type ParsedMessage } from "./parser.js";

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
}

// --- Plugin Implementation ---

type AgentPluginWithMessages = AgentPlugin & {
  getMessages(sessionId: string): ParsedMessage[];
};

function createPlugin(config: ClaudeCodeConfig = {}): AgentPluginWithMessages {
  const cliBin = config.cliBin ?? "claude";
  const stuckTimeout = config.stuckTimeout ?? DEFAULT_STUCK_TIMEOUT;
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const extraArgs = config.extraArgs ?? [];

  const processes = new Map<string, ProcessState>();

  function getState(handle: AgentHandle): ProcessState {
    const state = processes.get(handle.sessionId);
    if (!state) {
      throw new Error(
        `No running process for session ${handle.sessionId}`,
      );
    }
    return state;
  }

  const plugin: AgentPluginWithMessages = {
    getMessages(sessionId: string): ParsedMessage[] {
      const state = processes.get(sessionId);
      if (!state) return [];
      return [...state.messages];
    },

    async spawn(session: AgentSession): Promise<AgentHandle> {
      const args: string[] = [
        "--print",
        "--output-format",
        "json",
        "--verbose",
        ...extraArgs,
      ];

      // Session continuity via --resume
      if (session.sessionId) {
        args.push("--resume", session.sessionId);
      }

      // Append context as the prompt
      args.push(session.context);

      const proc = cpSpawn(cliBin, args, {
        cwd: session.workspacePath,
        stdio: ["pipe", "pipe", "pipe"],
        env: Object.fromEntries(
          Object.entries(process.env).filter(
            ([k]) => !k.startsWith("CLAUDECODE") && !k.startsWith("CLAUDE_CODE_")
          )
        ),
      });

      const now = Date.now();
      const state: ProcessState = {
        proc,
        sessionId: session.sessionId,
        lastOutputAt: now,
        exited: false,
        exitCode: null,
        buffer: "",
        messages: [],
      };

      processes.set(session.sessionId, state);

      // Close stdin for non-interactive sessions to prevent blocking
      proc.stdin?.end();

      // Stream stdout — parse JSONL
      proc.stdout?.on("data", (chunk: Buffer) => {
        state.lastOutputAt = Date.now();
        state.buffer += chunk.toString();
        const { messages, remainder } = parseChunk(state.buffer);
        state.buffer = remainder;
        state.messages.push(...messages);
      });

      // Stream stderr — treat as system messages
      proc.stderr?.on("data", (chunk: Buffer) => {
        state.lastOutputAt = Date.now();
        const text = chunk.toString().trim();
        if (text) {
          state.messages.push({
            type: "system",
            content: text,
            raw: text,
          });
        }
      });

      proc.on("exit", (code) => {
        state.exited = true;
        state.exitCode = code;
        // Flush remaining buffer
        if (state.buffer.trim()) {
          const { messages } = parseChunk(state.buffer + "\n");
          state.messages.push(...messages);
          state.buffer = "";
        }
      });

      proc.on("error", (err) => {
        state.exited = true;
        state.exitCode = -1;
        state.messages.push({
          type: "system",
          content: `Process error: ${err.message}`,
          raw: err.message,
        });
      });

      const handle: AgentHandle = {
        sessionId: session.sessionId,
        pid: proc.pid,
      };

      return handle;
    },

    async send(handle: AgentHandle, message: string): Promise<void> {
      const state = getState(handle);
      if (state.exited) {
        throw new Error(
          `Process for session ${handle.sessionId} has already exited`,
        );
      }
      if (!state.proc.stdin?.writable) {
        throw new Error(
          `stdin not writable for session ${handle.sessionId}`,
        );
      }
      state.proc.stdin.write(message + "\n");
    },

    async getActivity(handle: AgentHandle): Promise<ActivityState> {
      const state = processes.get(handle.sessionId);
      if (!state) return "exited";
      if (state.exited) return "exited";

      const elapsed = Date.now() - state.lastOutputAt;
      if (elapsed > stuckTimeout) return "stuck";
      // "active" if output in last 30s, otherwise "idle"
      if (elapsed < 30_000) return "active";
      return "idle";
    },

    async kill(handle: AgentHandle): Promise<void> {
      const state = processes.get(handle.sessionId);
      if (!state || state.exited) {
        processes.delete(handle.sessionId);
        return;
      }

      // Send SIGTERM
      state.proc.kill("SIGTERM");

      // Wait for graceful exit, then SIGKILL
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (!state.exited) {
            state.proc.kill("SIGKILL");
          }
          resolve();
        }, killGracePeriod);

        const onExit = () => {
          clearTimeout(timer);
          resolve();
        };

        if (state.exited) {
          clearTimeout(timer);
          resolve();
        } else {
          state.proc.once("exit", onExit);
        }
      });

      processes.delete(handle.sessionId);
    },
  };

  return plugin;
}

// --- Plugin Module Export ---

export const manifest: PluginManifest = {
  name: "claude-code",
  slot: "agent",
  version: "0.1.0",
};

export function create(config: unknown): AgentPluginWithMessages {
  return createPlugin(config as ClaudeCodeConfig | undefined);
}

// Default export for plugin loader compatibility
const pluginModule: PluginModule<AgentPlugin> = { manifest, create };
export default pluginModule;
