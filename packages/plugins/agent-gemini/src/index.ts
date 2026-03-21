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

export interface GeminiConfig {
  /** Path to gemini CLI binary. Defaults to "gemini". */
  cliBin?: string;
  /** Model to use. Defaults to "gemini-2.5-pro". */
  model?: string;
  /** Timeout (ms) before marking agent as "stuck". Default 5min. */
  stuckTimeout?: number;
  /** Timeout (ms) for SIGKILL after SIGTERM. Default 10s. */
  killGracePeriod?: number;
  /** Extra CLI args passed to every spawn. */
  extraArgs?: string[];
}

const DEFAULT_STUCK_TIMEOUT = 5 * 60 * 1000;
const DEFAULT_KILL_GRACE = 10 * 1000;
const DEFAULT_MODEL = "gemini-2.5-pro";

/**
 * Status of the Gemini CLI integration.
 *
 * The Gemini CLI (https://github.com/google-gemini/gemini-cli) is under active
 * development.  This plugin implements the full AgentPlugin interface and will
 * launch `gemini` with the flags documented below.  Because the CLI's output
 * format may still change, callers should be prepared for parse errors and
 * should treat this plugin as experimental until the Gemini CLI reaches a
 * stable release.
 *
 * Gemini CLI invocation pattern:
 *   gemini -p "<prompt>" -m <model> --sandbox -y
 *
 * Flags:
 *   -p           Prompt text (non-interactive single-shot mode)
 *   -m           Model selection
 *   --sandbox    Run with full sandbox permissions (auto-approve tools)
 *   -y           Auto-confirm prompts
 */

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
  unsubOutput?: () => void;
  unsubExit?: () => void;
}

// --- Extended plugin interface ---

export type GeminiPlugin = AgentPlugin & {
  getMessages(sessionId: string): ParsedMessage[];
  onEvent(sessionId: string, callback: (msg: ParsedMessage) => void): () => void;
  attachToRuntime(sessionId: string, runtimePlugin: RuntimePlugin, runtimeHandle: RuntimeHandle): void;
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

// --- Build CLI args ---

function buildArgs(
  session: AgentSession,
  model: string,
  extraArgs: string[],
): string[] {
  return [
    "-p", session.context,
    "-m", model,
    "--sandbox",
    "-y",
    ...extraArgs,
  ];
}

// --- Plugin Implementation ---

function createPlugin(config: GeminiConfig = {}): GeminiPlugin {
  const cliBin = config.cliBin ?? "gemini";
  const model = config.model ?? DEFAULT_MODEL;
  const stuckTimeout = config.stuckTimeout ?? DEFAULT_STUCK_TIMEOUT;
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const extraArgs = config.extraArgs ?? [];

  const processes = new Map<string, ProcessState>();
  const runtimeAttachments = new Map<string, RuntimeAttachment>();

  function getState(handle: AgentHandle): ProcessState {
    const state = processes.get(handle.sessionId);
    if (!state) {
      throw new Error(`No running process for session ${handle.sessionId}`);
    }
    return state;
  }

  function processBuffer(state: Pick<ProcessState, "buffer" | "messages" | "emitter">): void {
    const { messages, remainder } = parseChunk(state.buffer);
    state.buffer = remainder;
    for (const msg of messages) {
      state.messages.push(msg);
      state.emitter.emit("message", msg);
    }
  }

  function doSpawn(session: AgentSession): AgentHandle {
    const args = buildArgs(session, model, extraArgs);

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

    // Close stdin immediately -- prompt is passed via -p flag
    proc.stdin?.end();

    proc.stdout?.on("data", (chunk: Buffer) => {
      state.lastOutputAt = Date.now();
      state.buffer += chunk.toString();
      processBuffer(state);
    });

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

  const plugin: GeminiPlugin = {
    getLaunchCommand(session: AgentSession): AgentLaunchCommand {
      const args = buildArgs(session, model, extraArgs);
      return { command: cliBin, args };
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
      if (procState) return [...procState.messages];
      const rtState = runtimeAttachments.get(sessionId);
      if (rtState) return [...rtState.messages];
      return [];
    },

    onEvent(sessionId: string, callback: (msg: ParsedMessage) => void): () => void {
      const procState = processes.get(sessionId);
      const rtState = runtimeAttachments.get(sessionId);
      const emitter = procState?.emitter ?? rtState?.emitter;
      if (!emitter) return () => {};
      const listener = (msg: ParsedMessage) => callback(msg);
      emitter.on("message", listener);
      return () => { emitter.off("message", listener); };
    },

    attachToRuntime(sessionId: string, runtimePlugin: RuntimePlugin, runtimeHandle: RuntimeHandle): void {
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

      if (runtimePlugin.onOutput) {
        attachment.unsubOutput = runtimePlugin.onOutput(runtimeHandle, (data: string, stream: "stdout" | "stderr") => {
          attachment.lastOutputAt = Date.now();
          if (stream === "stdout") {
            attachment.buffer += data;
            processBuffer(attachment);
          } else {
            const text = data.trim();
            if (text) {
              const msg: ParsedMessage = { type: "system", content: text, raw: text };
              attachment.messages.push(msg);
              attachment.emitter.emit("message", msg);
            }
          }
        });
      }

      if (runtimePlugin.onExit) {
        attachment.unsubExit = runtimePlugin.onExit(runtimeHandle, (code: number | null) => {
          attachment.exited = true;
          attachment.exitCode = code;
          if (attachment.buffer.trim()) {
            attachment.buffer += "\n";
            processBuffer(attachment);
          }
        });
      }
    },

    async spawn(session: AgentSession): Promise<AgentHandle> {
      // NOTE: Gemini CLI support is experimental. This will attempt to spawn
      // the gemini CLI process but may fail if the CLI is not installed or
      // if the output format changes. Prefer using getLaunchCommand() with
      // a RuntimePlugin for production use.
      return doSpawn(session);
    },

    async send(handle: AgentHandle, message: string): Promise<void> {
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        if (rtState.exited) {
          throw new Error(`Process for session ${handle.sessionId} has already exited`);
        }
        await rtState.runtimePlugin.sendMessage(rtState.runtimeHandle, message + "\n");
        return;
      }

      const state = getState(handle);
      if (state.exited) {
        throw new Error(`Process for session ${handle.sessionId} has already exited`);
      }
      if (!state.proc.stdin?.writable) {
        throw new Error(`stdin not writable for session ${handle.sessionId}`);
      }
      state.proc.stdin.write(message + "\n");
    },

    async getActivity(handle: AgentHandle): Promise<ActivityState> {
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        if (rtState.exited) return "exited";
        const elapsed = Date.now() - rtState.lastOutputAt;
        if (elapsed > stuckTimeout) return "stuck";
        if (elapsed < 30_000) return "active";
        return "idle";
      }

      const state = processes.get(handle.sessionId);
      if (!state) return "exited";
      if (state.exited) return "exited";

      const elapsed = Date.now() - state.lastOutputAt;
      if (elapsed > stuckTimeout) return "stuck";
      if (elapsed < 30_000) return "active";
      return "idle";
    },

    async kill(handle: AgentHandle): Promise<void> {
      const rtState = runtimeAttachments.get(handle.sessionId);
      if (rtState) {
        rtState.unsubOutput?.();
        rtState.unsubExit?.();
        rtState.emitter.removeAllListeners();
        runtimeAttachments.delete(handle.sessionId);
        return;
      }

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
  name: "gemini",
  slot: "agent",
  version: "0.2.0",
};

export function create(config: unknown): GeminiPlugin {
  return createPlugin(config as GeminiConfig | undefined);
}

const pluginModule: PluginModule<AgentPlugin> = { manifest, create };
export default pluginModule;
