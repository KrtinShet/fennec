/**
 * CrashRecovery — persists execution state to survive daemon crashes.
 *
 * Uses a lock file at ~/.fennec/execution.lock to track:
 * - The PID of the running daemon
 * - Active session IDs
 * - Heartbeat timestamps for stale lock detection
 *
 * On startup, if a stale lock is found (dead PID), the service recovers
 * the list of sessions that were active when the crash occurred, so they
 * can be resumed or cleaned up.
 */

import { writeFile, readFile, unlink, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { hostname } from "node:os";
import { homedir } from "node:os";
import pino from "pino";
import type { Logger } from "../logger.js";

// ── Constants ──────────────────────────────────────────

const LOCK_DIR = join(homedir(), ".fennec");
const LOCK_FILE = join(LOCK_DIR, "execution.lock");
const HEARTBEAT_INTERVAL_MS = 10_000;
const STALE_THRESHOLD_MS = 30_000; // Consider stale if no heartbeat for 30s

// ── Types ──────────────────────────────────────────────

export interface LockState {
  pid: number;
  hostname: string;
  startedAt: string;
  activeSessions: string[];
  lastHeartbeat: string;
}

export interface CrashRecoveryDeps {
  lockDir?: string;
  lockFile?: string;
  heartbeatIntervalMs?: number;
  staleThresholdMs?: number;
  log?: Logger;
}

// ── CrashRecovery ──────────────────────────────────────

export class CrashRecovery {
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lockDir: string;
  private lockFile: string;
  private heartbeatMs: number;
  private staleMs: number;
  private log: Logger;

  constructor(deps?: CrashRecoveryDeps) {
    this.lockDir = deps?.lockDir ?? LOCK_DIR;
    this.lockFile = deps?.lockFile ?? LOCK_FILE;
    this.heartbeatMs = deps?.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS;
    this.staleMs = deps?.staleThresholdMs ?? STALE_THRESHOLD_MS;
    this.log = deps?.log ?? pino({ name: "crash-recovery", level: "info" });
  }

  /**
   * Attempt to acquire the execution lock.
   *
   * - If no lock exists: creates it and starts heartbeat.
   * - If lock exists with a dead PID: takes over (stale lock).
   * - If lock exists with a live PID: returns false.
   * - If lock exists but heartbeat is stale: takes over.
   */
  async acquireLock(sessionIds: string[]): Promise<boolean> {
    await mkdir(this.lockDir, { recursive: true });

    // Check for existing lock
    if (existsSync(this.lockFile)) {
      const existing = await this.readLock();
      if (existing) {
        const isAlive = await this.isProcessAlive(existing.pid);
        const isStale = this.isHeartbeatStale(existing.lastHeartbeat);

        if (isAlive && !isStale) {
          this.log.warn(
            { existingPid: existing.pid, hostname: existing.hostname },
            "Lock held by another active process",
          );
          return false;
        }

        // Stale lock or dead process — take over
        this.log.info(
          { existingPid: existing.pid, isAlive, isStale, staleSessions: existing.activeSessions },
          "Taking over stale or dead lock",
          );
      }
    }

    // Write our lock
    const lockState: LockState = {
      pid: process.pid,
      hostname: hostname(),
      startedAt: new Date().toISOString(),
      activeSessions: sessionIds,
      lastHeartbeat: new Date().toISOString(),
    };

    await this.writeLock(lockState);
    this.startHeartbeat();

    this.log.info(
      { pid: process.pid, sessionCount: sessionIds.length },
      "Execution lock acquired",
    );

    return true;
  }

  /**
   * Release the execution lock and stop heartbeat.
   */
  async releaseLock(): Promise<void> {
    this.stopHeartbeat();

    try {
      if (existsSync(this.lockFile)) {
        await unlink(this.lockFile);
        this.log.info("Execution lock released");
      }
    } catch (err) {
      this.log.warn({ err }, "Failed to release execution lock");
    }
  }

  /**
   * Update the lock with the current set of active sessions.
   */
  async updateLock(sessionIds: string[]): Promise<void> {
    const existing = await this.readLock();
    if (!existing) {
      this.log.warn("Cannot update lock — no lock file found");
      return;
    }

    existing.activeSessions = sessionIds;
    existing.lastHeartbeat = new Date().toISOString();
    await this.writeLock(existing);

    this.log.debug(
      { sessionCount: sessionIds.length },
      "Lock updated with active sessions",
    );
  }

  /**
   * Recover session IDs that were active when a crash occurred.
   * Returns an empty array if no stale lock is found.
   */
  async recoverSessions(): Promise<string[]> {
    if (!existsSync(this.lockFile)) {
      return [];
    }

    const lock = await this.readLock();
    if (!lock) return [];

    const isAlive = await this.isProcessAlive(lock.pid);
    if (isAlive) {
      // Process is still running — no recovery needed
      return [];
    }

    // Dead process with active sessions = crash recovery needed
    this.log.info(
      { deadPid: lock.pid, sessionCount: lock.activeSessions.length, crashedAt: lock.lastHeartbeat },
      "Found crashed execution with active sessions",
    );

    return lock.activeSessions;
  }

  /**
   * Check if a process with the given PID is still alive.
   */
  async isProcessAlive(pid: number): Promise<boolean> {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the current lock state, or null if no lock file exists.
   */
  async getLockState(): Promise<LockState | null> {
    return this.readLock();
  }

  /**
   * Clean up: release lock, stop heartbeat.
   */
  dispose(): void {
    this.stopHeartbeat();
  }

  // ── Internal ─────────────────────────────────────────

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      void this.heartbeat();
    }, this.heartbeatMs);

    // Unref so the interval doesn't keep the process alive
    if (this.heartbeatInterval.unref) {
      this.heartbeatInterval.unref();
    }
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private async heartbeat(): Promise<void> {
    try {
      const lock = await this.readLock();
      if (lock && lock.pid === process.pid) {
        lock.lastHeartbeat = new Date().toISOString();
        await this.writeLock(lock);
      }
    } catch (err) {
      this.log.warn({ err }, "Heartbeat write failed");
    }
  }

  private isHeartbeatStale(lastHeartbeat: string): boolean {
    const lastTime = new Date(lastHeartbeat).getTime();
    const elapsed = Date.now() - lastTime;
    return elapsed > this.staleMs;
  }

  private async readLock(): Promise<LockState | null> {
    try {
      const content = await readFile(this.lockFile, "utf-8");
      return JSON.parse(content) as LockState;
    } catch {
      return null;
    }
  }

  private async writeLock(state: LockState): Promise<void> {
    await writeFile(this.lockFile, JSON.stringify(state, null, 2), "utf-8");
  }
}
