// Daemon lifecycle management — auto-start, health checks, PID handling
import { spawn } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_PORT = 4567;
const DEFAULT_HOST = "127.0.0.1";
const HEALTH_CHECK_TIMEOUT_MS = 15_000;
const HEALTH_CHECK_INTERVAL_MS = 300;
const GRACEFUL_STOP_TIMEOUT_MS = 10_000;

// ---------------------------------------------------------------------------
// Environment helpers
// ---------------------------------------------------------------------------

function getPort(): number {
  const raw = process.env["FENNEC_PORT"];
  if (raw === undefined) return DEFAULT_PORT;
  const n = parseInt(raw, 10);
  return Number.isNaN(n) ? DEFAULT_PORT : n;
}

function getHost(): string {
  return process.env["FENNEC_HOST"] ?? DEFAULT_HOST;
}

function getBaseUrl(): string {
  return `http://${getHost()}:${getPort()}`;
}

function getDataDir(): string {
  return process.env["FENNEC_DATA_DIR"] ?? join(homedir(), ".fennec");
}

function getPidPath(): string {
  return join(getDataDir(), "daemon.pid");
}

function getLogPath(): string {
  return join(getDataDir(), "daemon.log");
}

// ---------------------------------------------------------------------------
// PID utilities
// ---------------------------------------------------------------------------

function readPid(): number | null {
  const pidPath = getPidPath();
  if (!existsSync(pidPath)) return null;
  const raw = readFileSync(pidPath, "utf-8").trim();
  const pid = parseInt(raw, 10);
  return Number.isNaN(pid) ? null : pid;
}

function writePid(pid: number): void {
  const dataDir = getDataDir();
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(getPidPath(), String(pid), "utf-8");
}

function removePidFile(): void {
  try {
    unlinkSync(getPidPath());
  } catch {
    // File may already be gone — that is fine.
  }
}

function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DaemonStatus {
  running: boolean;
  pid: number;
  port: number;
  uptime: number | null;
  activeAgents: number;
}

interface HealthResponse {
  status: string;
  pid: number;
  uptime: number | null;
  activeAgents: number;
}

export interface StartDaemonOptions {
  /** Override the default port (4567). */
  port?: number;
  /** Override the default host (127.0.0.1). */
  host?: string;
}

// ---------------------------------------------------------------------------
// Health check
// ---------------------------------------------------------------------------

async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const url = `${getBaseUrl()}/api/health`;
    const res = await fetch(url, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(3_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Daemon entry-point resolution
// ---------------------------------------------------------------------------

function findDaemonEntryPoint(): string | null {
  // Try several locations relative to the compiled CLI package.
  const candidates = [
    resolve(import.meta.dirname, "../../../daemon/dist/server.js"),
    resolve(import.meta.dirname, "../../daemon/dist/server.js"),
    resolve(import.meta.dirname, "../../../../packages/daemon/dist/server.js"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }

  return null;
}

// ---------------------------------------------------------------------------
// Port conflict detection
// ---------------------------------------------------------------------------

async function isPortInUse(port: number, host: string): Promise<boolean> {
  const { createServer } = await import("node:net");
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE") {
        resolve(true);
      } else {
        resolve(false);
      }
    });
    server.once("listening", () => {
      server.close(() => resolve(false));
    });
    server.listen(port, host);
  });
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Check whether the daemon is running and healthy.
 *
 * Cleans up stale PID files automatically.  Returns a `DaemonStatus` when
 * the daemon is reachable via its health endpoint, or a status object with
 * `running: false` otherwise.
 */
export async function checkDaemon(): Promise<DaemonStatus> {
  // Clean up stale PID files where the process has exited.
  const pid = readPid();
  if (pid !== null && !isProcessRunning(pid)) {
    removePidFile();
  }

  const health = await fetchHealth();
  if (health !== null) {
    return {
      running: true,
      pid: health.pid,
      port: getPort(),
      uptime: health.uptime,
      activeAgents: health.activeAgents,
    };
  }

  return {
    running: false,
    pid: pid !== null && isProcessRunning(pid) ? pid : 0,
    port: getPort(),
    uptime: null,
    activeAgents: 0,
  };
}

/**
 * Start the daemon as a detached background process.
 *
 * Resolves the daemon entry-point, spawns a `node` process in the
 * background with stdout/stderr piped to `~/.fennec/daemon.log`, writes a
 * PID file, and polls the health endpoint until it responds (up to 15 s).
 *
 * @throws if the daemon binary is not found, the port is already in use, or
 *         the health check times out.
 */
export async function startDaemon(
  opts?: StartDaemonOptions,
): Promise<DaemonStatus> {
  // If already running, return current status.
  const current = await checkDaemon();
  if (current.running) return current;

  // Locate the daemon entry-point.
  const daemonBin = findDaemonEntryPoint();
  if (daemonBin === null) {
    throw new Error(
      "Daemon entry point not found. Run: pnpm build --filter @fennec/daemon",
    );
  }

  // Determine the effective port/host (CLI opts override env vars).
  const port = opts?.port ?? getPort();
  const host = opts?.host ?? getHost();

  // Detect port conflicts before spawning.
  if (await isPortInUse(port, host)) {
    throw new Error(
      `Port ${port} is already in use on ${host}. ` +
        "Set FENNEC_PORT to use a different port or stop the conflicting process.",
    );
  }

  // Ensure data directory exists and open the log file.
  const dataDir = getDataDir();
  mkdirSync(dataDir, { recursive: true });

  const logPath = getLogPath();
  const logStream = createWriteStream(logPath, { flags: "a" });

  // Build env — forward current env and apply overrides.
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
  };
  env["FENNEC_PORT"] = String(port);
  env["FENNEC_HOST"] = host;

  const child = spawn("node", [daemonBin], {
    detached: true,
    stdio: ["ignore", logStream, logStream],
    env,
  });

  child.unref();

  const childPid = child.pid;
  if (childPid === undefined) {
    throw new Error("Failed to spawn daemon process");
  }

  // Persist PID so other CLI invocations can find the daemon.
  writePid(childPid);

  // Poll the health endpoint until the daemon is ready.
  const deadline = Date.now() + HEALTH_CHECK_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise<void>((r) => setTimeout(r, HEALTH_CHECK_INTERVAL_MS));

    // If the process died, fail fast.
    if (!isProcessRunning(childPid)) {
      removePidFile();
      throw new Error(
        `Daemon process exited unexpectedly. Check logs at: ${logPath}`,
      );
    }

    const health = await fetchHealth();
    if (health !== null) {
      // Update PID file with the PID the daemon reports (may differ if it
      // forks internally).
      if (health.pid !== childPid) {
        writePid(health.pid);
      }

      return {
        running: true,
        pid: health.pid,
        port,
        uptime: health.uptime,
        activeAgents: health.activeAgents,
      };
    }
  }

  throw new Error(
    `Daemon started (PID ${childPid}) but health check timed out after ` +
      `${HEALTH_CHECK_TIMEOUT_MS / 1_000}s. Check logs at: ${logPath}`,
  );
}

/**
 * Stop the daemon gracefully.
 *
 * Sends SIGTERM and waits up to 10 s for the process to exit.  If it is
 * still alive after that, sends SIGKILL.  Cleans up the PID file in all
 * cases.
 */
export async function stopDaemon(): Promise<void> {
  const pid = readPid();
  if (pid === null) return;

  if (!isProcessRunning(pid)) {
    removePidFile();
    return;
  }

  // Graceful shutdown.
  process.kill(pid, "SIGTERM");

  const deadline = Date.now() + GRACEFUL_STOP_TIMEOUT_MS;
  while (Date.now() < deadline && isProcessRunning(pid)) {
    await new Promise<void>((r) => setTimeout(r, 200));
  }

  // Force-kill if the process is stubborn.
  if (isProcessRunning(pid)) {
    process.kill(pid, "SIGKILL");
    // Give the OS a moment to reap the process.
    await new Promise<void>((r) => setTimeout(r, 500));
  }

  removePidFile();
}

/**
 * Ensure the daemon is running — start it automatically if necessary.
 *
 * Prints a user-facing message when the daemon needs to be started so that
 * the CLI does not appear to hang.
 */
export async function ensureDaemon(
  opts?: StartDaemonOptions,
): Promise<DaemonStatus> {
  const status = await checkDaemon();
  if (status.running) return status;

  // Let the user know what is happening.
  console.error("Starting Fennec daemon...");

  const started = await startDaemon(opts);

  console.error(
    `Fennec daemon ready (PID ${started.pid}, port ${started.port})`,
  );

  return started;
}
