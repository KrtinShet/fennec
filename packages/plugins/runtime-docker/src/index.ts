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

export interface DockerRuntimeConfig {
  /** Docker image to use. Default: "node:22-slim". */
  image?: string;
  /** Path to docker binary. Default: "docker". */
  dockerBin?: string;
  /** Grace period (ms) before SIGKILL after SIGTERM. Default 10s. */
  killGracePeriod?: number;
  /** Maximum output lines kept in ring buffer. Default 1000. */
  maxOutputLines?: number;
  /** Extra docker run arguments, e.g. ["--network", "host"]. */
  extraDockerArgs?: string[];
  /** Container workspace mount path. Default: "/workspace". */
  mountPath?: string;
}

const DEFAULT_IMAGE = "node:22-slim";
const DEFAULT_DOCKER_BIN = "docker";
const DEFAULT_KILL_GRACE = 10_000;
const DEFAULT_MAX_OUTPUT_LINES = 1000;
const DEFAULT_MOUNT_PATH = "/workspace";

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

export type DockerRuntime = RuntimePlugin & {
  /** Get the internal process state map size (for testing/diagnostics). */
  readonly activeCount: number;
};

// --- Plugin Implementation ---

function createPlugin(config: DockerRuntimeConfig = {}): DockerRuntime {
  const image = config.image ?? DEFAULT_IMAGE;
  const dockerBin = config.dockerBin ?? DEFAULT_DOCKER_BIN;
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const maxOutputLines = config.maxOutputLines ?? DEFAULT_MAX_OUTPUT_LINES;
  const extraDockerArgs = config.extraDockerArgs ?? [];
  const mountPath = config.mountPath ?? DEFAULT_MOUNT_PATH;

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

  const plugin: DockerRuntime = {
    name: "docker",

    get activeCount(): number {
      return processes.size;
    },

    async create(runtimeConfig: RuntimeCreateConfig): Promise<RuntimeHandle> {
      // Build environment flags
      const envFlags: string[] = [];
      if (runtimeConfig.environment) {
        for (const [k, v] of Object.entries(runtimeConfig.environment)) {
          envFlags.push("-e", `${k}=${v}`);
        }
      }

      // Build docker args
      const dockerArgs = [
        "run",
        "-i",
        "--rm",
        "-v",
        `${runtimeConfig.workspacePath}:${mountPath}`,
        "-w",
        mountPath,
        ...envFlags,
        ...extraDockerArgs,
        image,
        runtimeConfig.launchCommand,
        ...runtimeConfig.args,
      ];

      const proc = spawn(dockerBin, dockerArgs, {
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
        runtimeName: "docker",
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
  name: "docker",
  slot: "runtime",
  version: "0.1.0",
};

export function create(config: unknown): DockerRuntime {
  return createPlugin(config as DockerRuntimeConfig | undefined);
}

const pluginModule: PluginModule<RuntimePlugin> = { manifest, create };
export default pluginModule;
