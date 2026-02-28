import { spawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import type {
  RuntimePlugin,
  RuntimeCreateConfig,
  RuntimeHandle,
  PluginManifest,
  PluginModule,
} from "@fennec/core";

// --- Configuration ---

export interface SshRuntimeConfig {
  /** Remote host to connect to. */
  host: string;
  /** SSH user. Default: current user (process.env.USER). */
  user?: string;
  /** SSH port. Default: 22. */
  port?: number;
  /** Path to SSH identity file (private key). */
  identityFile?: string;
  /** Path to ssh binary. Default: "ssh". */
  sshBin?: string;
  /** Grace period (ms) before SIGKILL after SIGTERM. Default 10s. */
  killGracePeriod?: number;
  /** Maximum output lines kept in ring buffer. Default 1000. */
  maxOutputLines?: number;
}

const DEFAULT_SSH_BIN = "ssh";
const DEFAULT_KILL_GRACE = 10_000;
const DEFAULT_MAX_OUTPUT_LINES = 1000;

// --- Internal state per running process ---

interface ProcessState {
  proc: ChildProcess;
  exited: boolean;
  exitCode: number | null;
  outputLines: string[];
  lastOutputAt: number;
  emitter: EventEmitter;
}

// --- Extended plugin interface ---

export type SshRuntime = RuntimePlugin & {
  /** Get the internal process state map size (for testing/diagnostics). */
  readonly activeCount: number;
};

// --- Plugin Implementation ---

function createPlugin(config: SshRuntimeConfig): SshRuntime {
  const host = config.host;
  const user = config.user ?? process.env["USER"] ?? "root";
  const port = config.port ?? 22;
  const identityFile = config.identityFile;
  const sshBin = config.sshBin ?? DEFAULT_SSH_BIN;
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const maxOutputLines = config.maxOutputLines ?? DEFAULT_MAX_OUTPUT_LINES;

  const processes = new Map<string, ProcessState>();

  function getState(handle: RuntimeHandle): ProcessState {
    const state = processes.get(handle.id);
    if (!state) {
      throw new Error(`No running process for handle ${handle.id}`);
    }
    return state;
  }

  function appendLine(state: ProcessState, line: string): void {
    state.outputLines.push(line);
    if (state.outputLines.length > maxOutputLines) {
      state.outputLines.splice(0, state.outputLines.length - maxOutputLines);
    }
  }

  function wireStream(
    state: ProcessState,
    stream: NodeJS.ReadableStream | null,
    name: "stdout" | "stderr",
  ): void {
    if (!stream) return;

    let partial = "";

    stream.on("data", (chunk: Buffer) => {
      state.lastOutputAt = Date.now();
      const text = chunk.toString();

      // Emit raw data for onOutput subscribers
      state.emitter.emit("output", text, name);

      // Buffer lines for getOutput
      partial += text;
      const lines = partial.split("\n");
      // Last element is either empty (if text ended with \n) or a partial line
      partial = lines.pop() ?? "";
      for (const line of lines) {
        appendLine(state, line);
      }
    });

    stream.on("end", () => {
      // Flush any remaining partial line
      if (partial) {
        appendLine(state, partial);
        partial = "";
      }
    });
  }

  const plugin: SshRuntime = {
    name: "ssh",

    get activeCount(): number {
      return processes.size;
    },

    async create(runtimeConfig: RuntimeCreateConfig): Promise<RuntimeHandle> {
      // Build env string from environment config
      let envString = "";
      if (runtimeConfig.environment) {
        const envParts: string[] = [];
        for (const [k, v] of Object.entries(runtimeConfig.environment)) {
          envParts.push(`${k}=${v}`);
        }
        if (envParts.length > 0) {
          envString = envParts.join(" ") + " ";
        }
      }

      // Build remote command
      const argsStr = runtimeConfig.args.length > 0
        ? " " + runtimeConfig.args.join(" ")
        : "";
      const remoteCommand = `cd ${runtimeConfig.workspacePath} && ${envString}${runtimeConfig.launchCommand}${argsStr}`;

      // Build ssh args
      const sshArgs: string[] = ["-tt"];
      if (identityFile) {
        sshArgs.push("-i", identityFile);
      }
      if (port !== 22) {
        sshArgs.push("-p", String(port));
      }
      sshArgs.push(`${user}@${host}`, remoteCommand);

      const proc = spawn(sshBin, sshArgs, {
        stdio: ["pipe", "pipe", "pipe"],
      });

      const state: ProcessState = {
        proc,
        exited: false,
        exitCode: null,
        outputLines: [],
        lastOutputAt: Date.now(),
        emitter: new EventEmitter(),
      };

      processes.set(runtimeConfig.sessionId, state);

      wireStream(state, proc.stdout, "stdout");
      wireStream(state, proc.stderr, "stderr");

      proc.on("exit", (code) => {
        state.exited = true;
        state.exitCode = code;
        state.emitter.emit("exit", code);
      });

      proc.on("error", (err) => {
        state.exited = true;
        state.exitCode = -1;
        state.emitter.emit("output", `Process error: ${err.message}`, "stderr");
        state.emitter.emit("exit", -1);
      });

      if (runtimeConfig.closeStdin) {
        proc.stdin?.end();
      }

      return {
        id: runtimeConfig.sessionId,
        runtimeName: "ssh",
        data: { pid: proc.pid },
      };
    },

    async destroy(handle: RuntimeHandle): Promise<void> {
      const state = processes.get(handle.id);
      if (!state) return;

      if (state.exited) {
        state.emitter.removeAllListeners();
        processes.delete(handle.id);
        return;
      }

      state.proc.kill("SIGTERM");

      await new Promise<void>((resolve) => {
        if (state.exited) {
          resolve();
          return;
        }

        const timer = setTimeout(() => {
          if (!state.exited) {
            state.proc.kill("SIGKILL");
          }
          resolve();
        }, killGracePeriod);

        state.proc.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });

      state.emitter.removeAllListeners();
      processes.delete(handle.id);
    },

    async sendMessage(handle: RuntimeHandle, message: string): Promise<void> {
      const state = getState(handle);
      if (state.exited) {
        throw new Error(`Process ${handle.id} has already exited`);
      }
      if (!state.proc.stdin?.writable) {
        throw new Error(`stdin not writable for process ${handle.id}`);
      }
      state.proc.stdin.write(message);
    },

    async getOutput(handle: RuntimeHandle, lines?: number): Promise<string> {
      const state = getState(handle);
      if (lines === undefined || lines <= 0) {
        return state.outputLines.join("\n");
      }
      return state.outputLines.slice(-lines).join("\n");
    },

    async isAlive(handle: RuntimeHandle): Promise<boolean> {
      const state = processes.get(handle.id);
      if (!state) return false;
      return !state.exited;
    },

    onOutput(
      handle: RuntimeHandle,
      callback: (data: string, stream: "stdout" | "stderr") => void,
    ): () => void {
      const state = processes.get(handle.id);
      if (!state) return () => {};

      const listener = (data: string, stream: "stdout" | "stderr") =>
        callback(data, stream);
      state.emitter.on("output", listener);
      return () => {
        state.emitter.off("output", listener);
      };
    },

    onExit(
      handle: RuntimeHandle,
      callback: (code: number | null) => void,
    ): () => void {
      const state = processes.get(handle.id);
      if (!state) return () => {};

      const listener = (code: number | null) => callback(code);
      state.emitter.on("exit", listener);
      return () => {
        state.emitter.off("exit", listener);
      };
    },
  };

  return plugin;
}

// --- Plugin Module Export ---

export const manifest: PluginManifest = {
  name: "ssh",
  slot: "runtime",
  version: "0.1.0",
};

export function create(config: unknown): SshRuntime {
  return createPlugin(config as SshRuntimeConfig);
}

const pluginModule: PluginModule<RuntimePlugin> = { manifest, create };
export default pluginModule;
