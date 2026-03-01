import { readFileSync, writeFileSync, unlinkSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { DaemonConfig } from "./config.js";
import type { Logger } from "./logger.js";

export interface DaemonStatus {
  running: boolean;
  pid: number | null;
  uptime: number | null;
}

export class Lifecycle {
  private pidPath: string;
  private startedAt: number | null = null;
  private shutdownHandlers: Array<() => Promise<void>> = [];

  constructor(
    private config: DaemonConfig,
    private log: Logger,
  ) {
    this.pidPath = join(config.dataDir, "daemon.pid");
  }

  async start(): Promise<void> {
    mkdirSync(this.config.dataDir, { recursive: true });

    const existing = this.readPid();
    if (existing !== null && this.isProcessRunning(existing)) {
      throw new Error(`Daemon already running with PID ${existing}`);
    }

    writeFileSync(this.pidPath, String(process.pid), "utf-8");
    this.startedAt = Date.now();

    this.setupSignalHandlers();
    this.log.info({ pid: process.pid }, "Daemon started");
  }

  async stop(): Promise<void> {
    this.log.info("Graceful shutdown initiated");

    for (const handler of this.shutdownHandlers) {
      try {
        await handler();
      } catch (err) {
        this.log.error({ err }, "Error during shutdown handler");
      }
    }

    this.removePidFile();
    this.log.info("Daemon stopped");
  }

  status(): DaemonStatus {
    const pid = this.readPid();
    if (pid === null) {
      return { running: false, pid: null, uptime: null };
    }

    const running = this.isProcessRunning(pid);
    return {
      running,
      pid: running ? pid : null,
      uptime:
        running && this.startedAt !== null
          ? Math.floor((Date.now() - this.startedAt) / 1000)
          : null,
    };
  }

  getStartedAt(): number | null {
    return this.startedAt;
  }

  onShutdown(handler: () => Promise<void>): void {
    this.shutdownHandlers.push(handler);
  }

  private setupSignalHandlers(): void {
    const shutdown = async () => {
      await this.stop();
      process.exit(0);
    };

    process.on("SIGTERM", () => void shutdown());
    process.on("SIGINT", () => void shutdown());

    process.on("uncaughtException", (err, origin) => {
      this.log.fatal({ err, origin }, "Uncaught exception — process will exit");
      // Give pino transport time to flush before exiting
      setTimeout(() => process.exit(1), 150);
    });

    process.on("unhandledRejection", (reason) => {
      this.log.error(
        { err: reason instanceof Error ? reason : new Error(String(reason)) },
        "Unhandled promise rejection",
      );
      // Do NOT exit — unhandled rejections are recoverable
    });
  }

  private readPid(): number | null {
    if (!existsSync(this.pidPath)) return null;
    const raw = readFileSync(this.pidPath, "utf-8").trim();
    const pid = parseInt(raw, 10);
    return Number.isNaN(pid) ? null : pid;
  }

  private isProcessRunning(pid: number): boolean {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }

  private removePidFile(): void {
    try {
      unlinkSync(this.pidPath);
    } catch {
      // Already removed or doesn't exist
    }
  }
}
