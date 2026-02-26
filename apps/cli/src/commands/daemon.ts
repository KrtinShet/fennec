import { Command } from "commander";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import {
  api,
  readPid,
  isProcessRunning,
  getDataDir,
  getPidPath,
} from "../client.js";
import { success, error, info, warn, chalk } from "../format.js";

export function daemonCommand(): Command {
  const cmd = new Command("daemon").description("Manage the Fennec daemon");

  cmd
    .command("start")
    .description("Start the daemon process")
    .option("--foreground", "Run in foreground (no fork)")
    .option("--port <port>", "Override default port")
    .action(async (opts: { foreground?: boolean; port?: string }) => {
      // Check if already running
      const pid = readPid();
      if (pid !== null && isProcessRunning(pid)) {
        warn(`Daemon already running (PID ${pid})`);
        return;
      }

      const dataDir = getDataDir();
      mkdirSync(dataDir, { recursive: true });

      if (opts.foreground) {
        info("Starting daemon in foreground...");
        // In foreground mode, exec the daemon server directly
        const daemonBin = resolve(
          import.meta.dirname,
          "../../../daemon/dist/server.js",
        );
        if (!existsSync(daemonBin)) {
          error(
            `Daemon not built. Run: pnpm build --filter @fennec/daemon`,
          );
          process.exitCode = 1;
          return;
        }
        const env: Record<string, string> = { ...process.env as Record<string, string> };
        if (opts.port) env["FENNEC_PORT"] = opts.port;

        const child = spawn("node", [daemonBin], {
          stdio: "inherit",
          env,
        });
        child.on("exit", (code) => {
          process.exitCode = code ?? 1;
        });
        return;
      }

      // Background mode — fork the daemon
      const daemonBin = resolve(
        import.meta.dirname,
        "../../../daemon/dist/server.js",
      );
      if (!existsSync(daemonBin)) {
        error(
          `Daemon not built. Run: pnpm build --filter @fennec/daemon`,
        );
        process.exitCode = 1;
        return;
      }

      const logPath = resolve(dataDir, "daemon.log");
      const env: Record<string, string> = { ...process.env as Record<string, string> };
      if (opts.port) env["FENNEC_PORT"] = opts.port;

      const child = spawn("node", [daemonBin], {
        detached: true,
        stdio: ["ignore", "pipe", "pipe"],
        env,
      });

      child.unref();

      // Wait briefly and verify the daemon is up
      await new Promise<void>((res) => setTimeout(res, 1500));

      try {
        const health = await api.get<{ status: string; pid: number }>(
          "/api/health",
        );
        if (health.ok) {
          success(
            `Daemon started (PID ${health.data.pid ?? child.pid})`,
          );
          info(`Logs: ${logPath}`);
        } else {
          error("Daemon started but health check failed");
          process.exitCode = 1;
        }
      } catch {
        // Process may have started but health not yet ready
        if (child.pid && isProcessRunning(child.pid)) {
          success(`Daemon started (PID ${child.pid})`);
          info(`Logs: ${logPath}`);
        } else {
          error("Failed to start daemon");
          process.exitCode = 1;
        }
      }
    });

  cmd
    .command("stop")
    .description("Stop the running daemon")
    .action(async () => {
      const pid = readPid();
      if (pid === null) {
        warn("No daemon PID file found");
        return;
      }

      if (!isProcessRunning(pid)) {
        warn("Daemon not running (stale PID file)");
        // Clean up stale PID
        try {
          unlinkSync(getPidPath());
        } catch {
          // ignore
        }
        return;
      }

      // Send SIGTERM
      process.kill(pid, "SIGTERM");
      info(`Sent SIGTERM to daemon (PID ${pid})`);

      // Wait for graceful exit
      const deadline = Date.now() + 10_000;
      while (Date.now() < deadline && isProcessRunning(pid)) {
        await new Promise<void>((res) => setTimeout(res, 200));
      }

      if (isProcessRunning(pid)) {
        warn("Daemon did not stop gracefully, sending SIGKILL");
        process.kill(pid, "SIGKILL");
      }

      success("Daemon stopped");
    });

  cmd
    .command("status")
    .description("Show daemon status")
    .action(async () => {
      const pid = readPid();
      if (pid === null || !isProcessRunning(pid)) {
        console.log(chalk.red("Daemon is not running"));
        return;
      }

      try {
        const { data } = await api.get<{
          status: string;
          pid: number;
          uptime: number | null;
          activeAgents: number;
        }>("/api/health");

        console.log(chalk.green("Daemon is running"));
        console.log(`  PID:           ${data.pid}`);
        if (data.uptime !== null) {
          console.log(`  Uptime:        ${formatUptime(data.uptime)}`);
        }
        console.log(`  Active agents: ${data.activeAgents}`);
      } catch {
        console.log(chalk.yellow("Daemon PID exists but API unreachable"));
        console.log(`  PID: ${pid}`);
      }
    });

  return cmd;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}h ${remMins}m`;
}
