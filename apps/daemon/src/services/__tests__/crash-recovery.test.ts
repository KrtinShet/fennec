import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { CrashRecovery, type LockState } from "../crash-recovery.js";
import { writeFile, readFile, unlink, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";

// ── Test setup ─────────────────────────────────────────

let testDir: string;
let testLockFile: string;

beforeEach(async () => {
  testDir = join(tmpdir(), `fennec-test-${randomUUID()}`);
  testLockFile = join(testDir, "execution.lock");
  await mkdir(testDir, { recursive: true });
});

afterEach(async () => {
  // Clean up test directory
  try {
    if (existsSync(testLockFile)) {
      await unlink(testLockFile);
    }
  } catch {
    // Ignore
  }
});

function makeRecovery(overrides?: { heartbeatIntervalMs?: number; staleThresholdMs?: number }): CrashRecovery {
  return new CrashRecovery({
    lockDir: testDir,
    lockFile: testLockFile,
    heartbeatIntervalMs: overrides?.heartbeatIntervalMs ?? 100_000, // Slow heartbeat for tests
    staleThresholdMs: overrides?.staleThresholdMs ?? 30_000,
  });
}

// ── Tests ──────────────────────────────────────────────

describe("CrashRecovery", () => {
  // ── acquireLock ────────────────────────────────────

  describe("acquireLock", () => {
    it("creates a lock file when none exists", async () => {
      const recovery = makeRecovery();

      const acquired = await recovery.acquireLock(["s1", "s2"]);

      expect(acquired).toBe(true);
      expect(existsSync(testLockFile)).toBe(true);

      const lock = JSON.parse(await readFile(testLockFile, "utf-8")) as LockState;
      expect(lock.pid).toBe(process.pid);
      expect(lock.activeSessions).toEqual(["s1", "s2"]);
      expect(lock.hostname).toBeTruthy();

      await recovery.releaseLock();
      recovery.dispose();
    });

    it("returns false when lock held by another live process", async () => {
      // Write a lock with our own PID (which is alive)
      const fakeLock: LockState = {
        pid: process.pid,
        hostname: "testhost",
        startedAt: new Date().toISOString(),
        activeSessions: ["s1"],
        lastHeartbeat: new Date().toISOString(),
      };
      await writeFile(testLockFile, JSON.stringify(fakeLock), "utf-8");

      // Try to acquire from a "different" recovery instance
      // Since the PID is our own (alive) and heartbeat is fresh, it should fail
      const recovery = makeRecovery();
      const acquired = await recovery.acquireLock(["s3"]);

      expect(acquired).toBe(false);

      recovery.dispose();
    });

    it("takes over a stale lock (dead PID)", async () => {
      // Write a lock with a very unlikely PID
      const fakeLock: LockState = {
        pid: 999999999,
        hostname: "deadhost",
        startedAt: new Date().toISOString(),
        activeSessions: ["old-session"],
        lastHeartbeat: new Date().toISOString(),
      };
      await writeFile(testLockFile, JSON.stringify(fakeLock), "utf-8");

      const recovery = makeRecovery();
      const acquired = await recovery.acquireLock(["new-session"]);

      expect(acquired).toBe(true);

      const lock = JSON.parse(await readFile(testLockFile, "utf-8")) as LockState;
      expect(lock.pid).toBe(process.pid);
      expect(lock.activeSessions).toEqual(["new-session"]);

      await recovery.releaseLock();
      recovery.dispose();
    });

    it("takes over a lock with stale heartbeat", async () => {
      const staleTime = new Date(Date.now() - 60_000).toISOString(); // 60s ago
      const fakeLock: LockState = {
        pid: process.pid, // alive PID but stale heartbeat
        hostname: "testhost",
        startedAt: staleTime,
        activeSessions: ["old"],
        lastHeartbeat: staleTime,
      };
      await writeFile(testLockFile, JSON.stringify(fakeLock), "utf-8");

      const recovery = makeRecovery({ staleThresholdMs: 30_000 });
      const acquired = await recovery.acquireLock(["new"]);

      expect(acquired).toBe(true);

      await recovery.releaseLock();
      recovery.dispose();
    });
  });

  // ── releaseLock ────────────────────────────────────

  describe("releaseLock", () => {
    it("deletes the lock file", async () => {
      const recovery = makeRecovery();
      await recovery.acquireLock([]);

      expect(existsSync(testLockFile)).toBe(true);

      await recovery.releaseLock();

      expect(existsSync(testLockFile)).toBe(false);

      recovery.dispose();
    });

    it("no-ops when no lock file exists", async () => {
      const recovery = makeRecovery();

      // Should not throw
      await expect(recovery.releaseLock()).resolves.toBeUndefined();

      recovery.dispose();
    });
  });

  // ── updateLock ─────────────────────────────────────

  describe("updateLock", () => {
    it("updates active sessions in the lock file", async () => {
      const recovery = makeRecovery();
      await recovery.acquireLock(["s1"]);

      await recovery.updateLock(["s1", "s2", "s3"]);

      const lock = JSON.parse(await readFile(testLockFile, "utf-8")) as LockState;
      expect(lock.activeSessions).toEqual(["s1", "s2", "s3"]);

      await recovery.releaseLock();
      recovery.dispose();
    });

    it("no-ops when no lock file exists", async () => {
      const recovery = makeRecovery();

      // Should not throw
      await expect(recovery.updateLock(["s1"])).resolves.toBeUndefined();

      recovery.dispose();
    });
  });

  // ── recoverSessions ────────────────────────────────

  describe("recoverSessions", () => {
    it("returns empty array when no lock file exists", async () => {
      const recovery = makeRecovery();

      const sessions = await recovery.recoverSessions();

      expect(sessions).toEqual([]);

      recovery.dispose();
    });

    it("returns empty array when process is still alive", async () => {
      // Write lock with our own PID
      const fakeLock: LockState = {
        pid: process.pid,
        hostname: "testhost",
        startedAt: new Date().toISOString(),
        activeSessions: ["s1", "s2"],
        lastHeartbeat: new Date().toISOString(),
      };
      await writeFile(testLockFile, JSON.stringify(fakeLock), "utf-8");

      const recovery = makeRecovery();
      const sessions = await recovery.recoverSessions();

      expect(sessions).toEqual([]);

      recovery.dispose();
    });

    it("returns session IDs when process is dead", async () => {
      const fakeLock: LockState = {
        pid: 999999999, // Dead PID
        hostname: "deadhost",
        startedAt: new Date().toISOString(),
        activeSessions: ["crashed-s1", "crashed-s2"],
        lastHeartbeat: new Date().toISOString(),
      };
      await writeFile(testLockFile, JSON.stringify(fakeLock), "utf-8");

      const recovery = makeRecovery();
      const sessions = await recovery.recoverSessions();

      expect(sessions).toEqual(["crashed-s1", "crashed-s2"]);

      recovery.dispose();
    });
  });

  // ── isProcessAlive ─────────────────────────────────

  describe("isProcessAlive", () => {
    it("returns true for the current process", async () => {
      const recovery = makeRecovery();

      const alive = await recovery.isProcessAlive(process.pid);

      expect(alive).toBe(true);

      recovery.dispose();
    });

    it("returns false for a non-existent PID", async () => {
      const recovery = makeRecovery();

      const alive = await recovery.isProcessAlive(999999999);

      expect(alive).toBe(false);

      recovery.dispose();
    });
  });

  // ── getLockState ───────────────────────────────────

  describe("getLockState", () => {
    it("returns null when no lock exists", async () => {
      const recovery = makeRecovery();

      const state = await recovery.getLockState();

      expect(state).toBeNull();

      recovery.dispose();
    });

    it("returns lock state when lock exists", async () => {
      const recovery = makeRecovery();
      await recovery.acquireLock(["s1"]);

      const state = await recovery.getLockState();

      expect(state).toBeDefined();
      expect(state!.pid).toBe(process.pid);
      expect(state!.activeSessions).toEqual(["s1"]);

      await recovery.releaseLock();
      recovery.dispose();
    });
  });
});
