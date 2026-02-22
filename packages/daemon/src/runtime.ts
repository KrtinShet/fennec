import { spawn } from "node:child_process";
import EventEmitter from "node:events";
import fs from "node:fs";
import net from "node:net";
import readline from "node:readline";
import stripAnsi from "strip-ansi";
import { Logger, type OutputFormat } from "./logger.js";
import type { IDaemonRuntime } from "./runtime.types.js";
import type { DaemonEventAPIBody } from "./shared.js";
import { nanoid } from "nanoid/non-secure";

/**
 * Production implementation of the daemon runtime.
 * Manages Unix socket server, process spawning, and API communication.
 */
export class DaemonRuntime implements IDaemonRuntime {
  readonly url: string;
  readonly logger: Logger;
  readonly unixSocketPath: string;
  private isTerminated = false;
  private eventEmitter = new EventEmitter();
  private sigtermHandler: NodeJS.SignalsListener;
  private sigintHandler: NodeJS.SignalsListener;
  private unixSocketServer: net.Server | null = null;

  constructor({
    url,
    unixSocketPath,
    outputFormat,
  }: {
    url: string;
    unixSocketPath: string;
    outputFormat: OutputFormat;
  }) {
    this.url = url;
    this.unixSocketPath = unixSocketPath;
    this.logger = new Logger(outputFormat);

    this.sigtermHandler = () => {
      this.logger.info("SIGTERM received");
      this.teardown();
    };
    this.sigintHandler = () => {
      this.logger.info("SIGINT received");
      this.teardown();
    };
    process.on("SIGTERM", this.sigtermHandler);
    process.on("SIGINT", this.sigintHandler);

    this.createUnixSocket();
  }

  get normalizedUrl() {
    return this.url.replace(/\/+$/, "");
  }

  private createUnixSocket() {
    // Remove stale socket file if it exists
    if (fs.existsSync(this.unixSocketPath)) {
      fs.unlinkSync(this.unixSocketPath);
    }
    this.unixSocketServer = net.createServer();
    this.unixSocketServer.listen(this.unixSocketPath);
    this.unixSocketServer.on("listening", () => {
      this.logger.info("Unix socket server listening");
    });
    this.unixSocketServer.on("error", (error) => {
      this.logger.error("Unix socket server error", {
        error: error instanceof Error ? error.message : String(error),
      });
    });
    this.onTeardown(() => {
      if (this.unixSocketServer) {
        this.unixSocketServer.close();
        this.unixSocketServer = null;
      }
      if (fs.existsSync(this.unixSocketPath)) {
        fs.unlinkSync(this.unixSocketPath);
      }
    });
  }

  async teardown() {
    if (this.isTerminated) return;
    this.isTerminated = true;
    process.off("SIGTERM", this.sigtermHandler);
    process.off("SIGINT", this.sigintHandler);
    await Promise.allSettled(
      this.eventEmitter.listeners("teardown").map((fn) => fn()),
    );
    this.exitProcess();
  }

  exitProcess() {
    // Use graceful exit instead of SIGKILL to allow cleanup handlers to run.
    // SIGKILL of the process group is too aggressive and prevents proper shutdown.
    process.exit(0);
  }

  onTeardown(callback: () => Promise<void> | void) {
    this.eventEmitter.on("teardown", callback);
  }

  /** Current daemon token — updated on refresh. */
  private currentToken: string | null = null;

  /** Set the daemon token (called when token is received or refreshed). */
  setToken(token: string): void {
    this.currentToken = token;
  }

  /** Get the current daemon token. */
  getToken(): string | null {
    return this.currentToken;
  }

  async serverPost(body: DaemonEventAPIBody, token: string) {
    const url = `${this.url}/api/daemon-event`;
    this.logger.info(`POST to ${url}`);
    // Use the latest refreshed token if available, else use the provided token
    const effectiveToken = this.currentToken ?? token;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Handle token refresh from response header
    const refreshedToken = response.headers.get("X-Daemon-Token-Refresh");
    if (refreshedToken) {
      this.currentToken = refreshedToken;
      this.logger.info("Daemon token refreshed from response header");
    }
  }

  async listenToUnixSocket(
    callback: (dataStr: string) => Promise<void> | void,
  ) {
    if (this.isTerminated) return;
    if (!this.unixSocketServer) {
      throw new Error("Unix socket server is not initialized");
    }
    // Register the connection handler once. Each new connection gets its own
    // socket and buffer — no need to re-register on disconnect/error.
    this.unixSocketServer.removeAllListeners("connection");
    this.unixSocketServer.on("connection", (socket) => {
      let buffer = "";
      socket.on("data", async (socketData) => {
        buffer += socketData.toString();
        let parsedPayload: { id: string; data: string } | null = null;
        try {
          parsedPayload = JSON.parse(buffer);
          buffer = "";
        } catch {
          // Continue accumulating
        }
        if (!parsedPayload) return;
        const { id, data: payloadData } = parsedPayload;
        try {
          await callback(payloadData);
          socket.write(JSON.stringify({ status: "ACK", id }), () => {});
        } catch (e) {
          this.logger.error("Error handling unix socket message", {
            error: e instanceof Error ? e.message : String(e),
          });
          socket.write(
            JSON.stringify({ status: "ERROR", id, error: String(e) }),
            () => {},
          );
        }
      });
      socket.on("end", () => {
        this.logger.info("Unix socket connection ended");
        // No need to re-register — the server's "connection" handler
        // will fire for the next client connection automatically.
      });
      socket.on("error", (error) => {
        this.logger.error("Unix socket connection error", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  killChildProcessGroup(pid: number) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch (error) {
      this.logger.error("Error killing child process group", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  spawnCommandLine(
    command: string,
    {
      env,
      onStdoutLine,
      onStderr,
      onError,
      onClose,
    }: {
      env: Record<string, string | undefined>;
      onStdoutLine: (line: string) => void;
      onStderr: (data: string) => void;
      onError: (error: Error) => void;
      onClose: (code: number | null) => void;
    },
  ): {
    processId: number | undefined;
    pollInterval: NodeJS.Timeout | undefined;
  } {
    const child = spawn("bash", ["-lc", command], {
      env,
      detached: true,
      stdio: ["inherit", "pipe", "pipe"],
    });

    let closeHandled = false;
    let pollInterval: NodeJS.Timeout | undefined;
    let rl: readline.Interface | undefined;
    const errorToReport: Error | null = null;

    const handleClose = (
      code: number | null,
      source: string,
      error?: Error,
    ) => {
      if (closeHandled) return;
      closeHandled = true;
      if (pollInterval) clearInterval(pollInterval);
      if (rl) rl.close();
      this.logger.info("Process close handled", {
        pid: child.pid,
        code,
        source,
      });
      if (error || errorToReport) {
        onError(error || errorToReport!);
      }
      onClose(code);
    };

    if (child.stdout) {
      rl = readline.createInterface({
        input: child.stdout,
        crlfDelay: Infinity,
      });
      rl.on("line", (line) => {
        if (line.trim()) {
          onStdoutLine(stripAnsi(line));
        }
      });
      child.stdout.on("end", () => {
        if (rl) rl.close();
      });
    }

    if (child.stderr) {
      child.stderr.on("data", (data: Buffer) => {
        onStderr(data.toString());
      });
    }

    child.on("exit", (code) => handleClose(code, "exit"));
    child.on("close", (code) => handleClose(code, "close"));
    child.on("error", (error) => handleClose(null, "error", error));

    // Poll fallback: check if process is still alive every 2s
    const pid = child.pid;
    if (pid) {
      pollInterval = setInterval(() => {
        try {
          process.kill(pid, 0);
        } catch {
          this.logger.warn("Process no longer exists (detected via polling)", {
            pid,
          });
          handleClose(null, "poll");
        }
      }, 2000);
    }

    return { processId: child.pid, pollInterval };
  }

  readFileSync(path: string) {
    return fs.readFileSync(path, "utf8");
  }

  writeFileSync(path: string, data: string) {
    fs.writeFileSync(path, data, "utf8");
  }

  appendFileSync(path: string, data: string) {
    fs.appendFileSync(path, data);
  }
}

// Re-export the interface for convenience
export type { IDaemonRuntime } from "./runtime.types.js";

/**
 * Write a message to the daemon's Unix socket and wait for acknowledgement.
 */
export async function writeToUnixSocket({
  unixSocketPath,
  dataStr,
  timeout = 100,
}: {
  unixSocketPath: string;
  dataStr: string;
  timeout?: number;
}) {
  await Promise.race([
    new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              `Timeout after ${timeout}ms. The daemon socket may not be running.`,
            ),
          ),
        timeout,
      ),
    ),
    new Promise<void>((resolve, reject) => {
      const msgId = nanoid();
      let resolved = false;
      const client = net.createConnection({ path: unixSocketPath }, () => {
        client.write(JSON.stringify({ id: msgId, data: dataStr }), () => {});
      });
      client.on("data", (buffer) => {
        try {
          const response = JSON.parse(buffer.toString());
          if (response.id === msgId) {
            if (response.status === "ACK") {
              resolved = true;
              client.end();
              resolve();
            } else if (response.status === "ERROR") {
              reject(new Error(response.error));
            } else {
              reject(
                new Error(`Unexpected response: ${JSON.stringify(response)}`),
              );
            }
          }
        } catch {
          // Wait for more data
        }
      });
      client.on("error", (err) => reject(err));
      client.on("close", () => {
        if (!resolved) {
          reject(new Error("Unix socket closed before ACK received"));
        }
      });
    }),
  ]);
}
