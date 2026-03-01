import { spawn, type ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import type {
  RuntimePlugin,
  RuntimeCreateConfig,
  RuntimeHandle,
  PluginManifest,
  PluginModule,
} from "@fennec/core";
import { type PluginLogger, noopLogger } from "@fennec/shared";

// Re-export logger type for consumers
export type { PluginLogger } from "@fennec/shared";

// --- Configuration ---

export interface ProcessRuntimeConfig {
  /** Grace period (ms) before SIGKILL after SIGTERM. Default 10s. */
  killGracePeriod?: number;
  /** Maximum output lines kept in ring buffer. Default 1000. */
  maxOutputLines?: number;
  /** Optional structured logger. Defaults to noop (silent). */
  log?: PluginLogger;
}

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

export type ProcessRuntime = RuntimePlugin & {
  /** Get the internal process state map size (for testing/diagnostics). */
  readonly activeCount: number;
};

// --- Plugin Implementation ---

function createPlugin(config: ProcessRuntimeConfig = {}): ProcessRuntime {
  const killGracePeriod = config.killGracePeriod ?? DEFAULT_KILL_GRACE;
  const maxOutputLines = config.maxOutputLines ?? DEFAULT_MAX_OUTPUT_LINES;
  const log = config.log ?? noopLogger;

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
    sessionId: string,
  ): void {
    if (!stream) return;

    log.debug({ sessionId, stream: name }, "wiring stream handler");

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

  const plugin: ProcessRuntime = {
    name: "process",

    get activeCount(): number {
      return processes.size;
    },

    async create(runtimeConfig: RuntimeCreateConfig): Promise<RuntimeHandle> {
      log.info(
        { sessionId: runtimeConfig.sessionId, command: runtimeConfig.launchCommand, args: runtimeConfig.args, cwd: runtimeConfig.workspacePath },
        "spawning runtime process",
      );

      const proc = spawn(runtimeConfig.launchCommand, runtimeConfig.args, {
        cwd: runtimeConfig.workspacePath,
        stdio: ["pipe", "pipe", "pipe"],
        env: runtimeConfig.environment,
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

      log.info(
        { sessionId: runtimeConfig.sessionId, pid: proc.pid, activeCount: processes.size },
        "runtime process spawned",
      );

      wireStream(state, proc.stdout, "stdout", runtimeConfig.sessionId);
      wireStream(state, proc.stderr, "stderr", runtimeConfig.sessionId);

      proc.on("exit", (code) => {
        state.exited = true;
        state.exitCode = code;
        log.info(
          { sessionId: runtimeConfig.sessionId, pid: proc.pid, exitCode: code, activeCount: processes.size - 1 },
          "runtime process exited",
        );
        state.emitter.emit("exit", code);
      });

      proc.on("error", (err) => {
        state.exited = true;
        state.exitCode = -1;
        log.error(
          { sessionId: runtimeConfig.sessionId, pid: proc.pid, error: err.message },
          "runtime process error",
        );
        state.emitter.emit("output", `Process error: ${err.message}`, "stderr");
        state.emitter.emit("exit", -1);
      });

      if (runtimeConfig.closeStdin) {
        proc.stdin?.end();
        log.debug({ sessionId: runtimeConfig.sessionId }, "stdin closed per config");
      }

      return {
        id: runtimeConfig.sessionId,
        runtimeName: "process",
        data: { pid: proc.pid },
      };
    },

    async destroy(handle: RuntimeHandle): Promise<void> {
      const state = processes.get(handle.id);
      if (!state) {
        log.debug({ sessionId: handle.id }, "destroy called for unknown handle (noop)");
        return;
      }

      if (state.exited) {
        log.debug({ sessionId: handle.id, exitCode: state.exitCode }, "destroy called for already-exited process, cleaning up");
        state.emitter.removeAllListeners();
        processes.delete(handle.id);
        return;
      }

      const pid = state.proc.pid;
      log.info({ sessionId: handle.id, pid }, "sending SIGTERM to runtime process");
      state.proc.kill("SIGTERM");

      await new Promise<void>((resolve) => {
        if (state.exited) {
          resolve();
          return;
        }

        const timer = setTimeout(() => {
          if (!state.exited) {
            log.warn({ sessionId: handle.id, pid, gracePeriodMs: killGracePeriod }, "SIGTERM timed out, escalating to SIGKILL");
            state.proc.kill("SIGKILL");
          }
          resolve();
        }, killGracePeriod);

        state.proc.once("exit", () => {
          clearTimeout(timer);
          log.info({ sessionId: handle.id, pid, exitCode: state.exitCode }, "runtime process terminated");
          resolve();
        });
      });

      state.emitter.removeAllListeners();
      processes.delete(handle.id);
      log.debug({ sessionId: handle.id, activeCount: processes.size }, "process state cleaned up");
    },

    async sendMessage(handle: RuntimeHandle, message: string): Promise<void> {
      const state = getState(handle);
      if (state.exited) {
        log.warn({ sessionId: handle.id }, "attempted send to exited process");
        throw new Error(`Process ${handle.id} has already exited`);
      }
      if (!state.proc.stdin?.writable) {
        log.warn({ sessionId: handle.id }, "stdin not writable");
        throw new Error(`stdin not writable for process ${handle.id}`);
      }
      log.debug({ sessionId: handle.id, messageLength: message.length }, "sending message to process stdin");
      state.proc.stdin.write(message);
    },

    async getOutput(handle: RuntimeHandle, lines?: number): Promise<string> {
      const state = getState(handle);
      const totalLines = state.outputLines.length;
      if (lines === undefined || lines <= 0) {
        log.debug({ sessionId: handle.id, linesReturned: totalLines }, "returning all output lines");
        return state.outputLines.join("\n");
      }
      const returned = state.outputLines.slice(-lines);
      log.debug({ sessionId: handle.id, linesReturned: returned.length, linesRequested: lines }, "returning output lines");
      return returned.join("\n");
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
  name: "process",
  slot: "runtime",
  version: "0.1.0",
};

export function create(config: unknown): ProcessRuntime {
  return createPlugin(config as ProcessRuntimeConfig | undefined);
}

const pluginModule: PluginModule<RuntimePlugin> = { manifest, create };
export default pluginModule;
