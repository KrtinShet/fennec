import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SessionManager, type SessionConfig } from "../session-manager.js";

// ── Helpers ────────────────────────────────────────────

function makeConfig(overrides?: Partial<SessionConfig>): SessionConfig {
  return {
    taskId: "task-1",
    projectId: "proj-1",
    projectPath: "/tmp/project",
    role: "worker",
    compiledContext: "Build the feature",
    modelTier: "standard",
    timeoutMinutes: 30,
    maxRetries: 2,
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────

describe("SessionManager", () => {
  let manager: SessionManager;

  beforeEach(() => {
    vi.useFakeTimers();
    manager = new SessionManager();
  });

  afterEach(() => {
    manager.dispose();
    vi.useRealTimers();
  });

  // ── createSession ──────────────────────────────────

  describe("createSession", () => {
    it("creates a session in pending state and returns an ID", () => {
      const id = manager.createSession(makeConfig());

      expect(id).toBeDefined();
      expect(typeof id).toBe("string");

      const session = manager.getSession(id);
      expect(session).toBeDefined();
      expect(session!.status).toBe("pending");
      expect(session!.taskId).toBe("task-1");
      expect(session!.role).toBe("worker");
      expect(session!.modelTier).toBe("standard");
      expect(session!.startedAt).toBeNull();
      expect(session!.retryCount).toBe(0);
    });

    it("emits session:created event", () => {
      const handler = vi.fn();
      manager.on("session:created", handler);

      const id = manager.createSession(makeConfig());

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({ sessionId: id, taskId: "task-1" });
    });

    it("creates unique IDs for each session", () => {
      const id1 = manager.createSession(makeConfig({ taskId: "t1" }));
      const id2 = manager.createSession(makeConfig({ taskId: "t2" }));

      expect(id1).not.toBe(id2);
    });
  });

  // ── startSession ───────────────────────────────────

  describe("startSession", () => {
    it("transitions session to running state", () => {
      const id = manager.createSession(makeConfig());
      manager.startSession(id);

      const session = manager.getSession(id);
      expect(session!.status).toBe("running");
      expect(session!.startedAt).toBeInstanceOf(Date);
    });

    it("emits session:started event", () => {
      const handler = vi.fn();
      manager.on("session:started", handler);

      const id = manager.createSession(makeConfig());
      manager.startSession(id);

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({ sessionId: id, taskId: "task-1" });
    });

    it("throws if session not found", () => {
      expect(() => manager.startSession("nonexistent")).toThrow("Session not found");
    });

    it("throws if session is not in pending state", () => {
      const id = manager.createSession(makeConfig());
      manager.startSession(id);

      expect(() => manager.startSession(id)).toThrow("Cannot start session in status: running");
    });

    it("sets up timeout supervision", () => {
      const handler = vi.fn();
      manager.on("session:timeout", handler);

      const id = manager.createSession(makeConfig({ timeoutMinutes: 5 }));
      manager.startSession(id);

      // Advance time past timeout
      vi.advanceTimersByTime(5 * 60 * 1000 + 1);

      const session = manager.getSession(id);
      expect(session!.status).toBe("timeout");
      expect(handler).toHaveBeenCalledOnce();
    });
  });

  // ── completeSession ────────────────────────────────

  describe("completeSession", () => {
    it("transitions session to completed with metrics", () => {
      const id = manager.createSession(makeConfig());
      manager.startSession(id);
      manager.completeSession(id, { tokensUsed: 5000, cost: 0.05 });

      const session = manager.getSession(id);
      expect(session!.status).toBe("completed");
      expect(session!.completedAt).toBeInstanceOf(Date);
      expect(session!.tokensUsed).toBe(5000);
      expect(session!.cost).toBe(0.05);
    });

    it("emits session:completed event", () => {
      const handler = vi.fn();
      manager.on("session:completed", handler);

      const id = manager.createSession(makeConfig());
      manager.startSession(id);
      manager.completeSession(id, { tokensUsed: 5000, cost: 0.05 });

      expect(handler).toHaveBeenCalledWith({
        sessionId: id,
        taskId: "task-1",
        tokensUsed: 5000,
        cost: 0.05,
      });
    });

    it("clears the timeout timer", () => {
      const handler = vi.fn();
      manager.on("session:timeout", handler);

      const id = manager.createSession(makeConfig({ timeoutMinutes: 5 }));
      manager.startSession(id);
      manager.completeSession(id, { tokensUsed: 1000, cost: 0.01 });

      // Advance past what would have been the timeout
      vi.advanceTimersByTime(10 * 60 * 1000);
      expect(handler).not.toHaveBeenCalled();
    });

    it("throws if session not found", () => {
      expect(() => manager.completeSession("nonexistent", { tokensUsed: 0, cost: 0 }))
        .toThrow("Session not found");
    });
  });

  // ── failSession ────────────────────────────────────

  describe("failSession", () => {
    it("returns shouldRetry: true and escalates model when retries available", () => {
      const id = manager.createSession(makeConfig({ modelTier: "light", maxRetries: 2 }));
      manager.startSession(id);

      const result = manager.failSession(id, "Build failed");

      expect(result.shouldRetry).toBe(true);
      expect(result.newModelTier).toBe("standard");

      const session = manager.getSession(id);
      expect(session!.status).toBe("pending");
      expect(session!.retryCount).toBe(1);
      expect(session!.modelTier).toBe("standard");
    });

    it("escalates from standard to heavy on second retry", () => {
      const id = manager.createSession(makeConfig({ modelTier: "standard", maxRetries: 2 }));
      manager.startSession(id);

      const result1 = manager.failSession(id, "Error 1");
      expect(result1.newModelTier).toBe("heavy");

      const session = manager.getSession(id);
      expect(session!.modelTier).toBe("heavy");
    });

    it("returns shouldRetry: false when no retries remain", () => {
      const id = manager.createSession(makeConfig({ maxRetries: 1 }));
      manager.startSession(id);

      // First failure — retry
      manager.failSession(id, "Error 1");
      manager.startSession(id);

      // Second failure — no more retries
      const result = manager.failSession(id, "Error 2");

      expect(result.shouldRetry).toBe(false);
      expect(result.newModelTier).toBeUndefined();

      const session = manager.getSession(id);
      expect(session!.status).toBe("failed");
      expect(session!.completedAt).toBeInstanceOf(Date);
    });

    it("emits session:retry on retriable failure", () => {
      const handler = vi.fn();
      manager.on("session:retry", handler);

      const id = manager.createSession(makeConfig({ maxRetries: 1 }));
      manager.startSession(id);
      manager.failSession(id, "Error");

      expect(handler).toHaveBeenCalledOnce();
    });

    it("emits session:failed on permanent failure", () => {
      const handler = vi.fn();
      manager.on("session:failed", handler);

      const id = manager.createSession(makeConfig({ maxRetries: 0 }));
      manager.startSession(id);
      manager.failSession(id, "Fatal error");

      expect(handler).toHaveBeenCalledWith({
        sessionId: id,
        taskId: "task-1",
        error: "Fatal error",
      });
    });
  });

  // ── markStuck ──────────────────────────────────────

  describe("markStuck", () => {
    it("transitions session to stuck state", () => {
      const id = manager.createSession(makeConfig());
      manager.startSession(id);
      manager.markStuck(id, "idle timeout");

      const session = manager.getSession(id);
      expect(session!.status).toBe("stuck");
      expect(session!.error).toBe("idle timeout");
    });

    it("emits session:stuck event", () => {
      const handler = vi.fn();
      manager.on("session:stuck", handler);

      const id = manager.createSession(makeConfig());
      manager.startSession(id);
      manager.markStuck(id, "idle timeout");

      expect(handler).toHaveBeenCalledWith({
        sessionId: id,
        taskId: "task-1",
        reason: "idle timeout",
      });
    });

    it("no-ops for unknown session IDs", () => {
      expect(() => manager.markStuck("nonexistent", "reason")).not.toThrow();
    });
  });

  // ── Query methods ──────────────────────────────────

  describe("getSessionsByTask", () => {
    it("returns all sessions for a given task", () => {
      manager.createSession(makeConfig({ taskId: "t1" }));
      manager.createSession(makeConfig({ taskId: "t1" }));
      manager.createSession(makeConfig({ taskId: "t2" }));

      expect(manager.getSessionsByTask("t1")).toHaveLength(2);
      expect(manager.getSessionsByTask("t2")).toHaveLength(1);
      expect(manager.getSessionsByTask("t3")).toHaveLength(0);
    });
  });

  describe("getActiveSessions", () => {
    it("returns only running sessions", () => {
      const id1 = manager.createSession(makeConfig({ taskId: "t1" }));
      const id2 = manager.createSession(makeConfig({ taskId: "t2" }));
      manager.createSession(makeConfig({ taskId: "t3" })); // pending

      manager.startSession(id1);
      manager.startSession(id2);
      manager.completeSession(id2, { tokensUsed: 0, cost: 0 });

      const active = manager.getActiveSessions();
      expect(active).toHaveLength(1);
      expect(active[0]!.id).toBe(id1);
    });
  });

  describe("getAllSessions", () => {
    it("returns all tracked sessions", () => {
      manager.createSession(makeConfig({ taskId: "t1" }));
      manager.createSession(makeConfig({ taskId: "t2" }));
      manager.createSession(makeConfig({ taskId: "t3" }));

      expect(manager.getAllSessions()).toHaveLength(3);
    });
  });

  // ── removeSession ──────────────────────────────────

  describe("removeSession", () => {
    it("removes a session from tracking", () => {
      const id = manager.createSession(makeConfig());

      manager.removeSession(id);
      expect(manager.getSession(id)).toBeUndefined();
    });
  });

  // ── Timeout behavior ──────────────────────────────

  describe("timeout supervision", () => {
    it("does not timeout if session completes before timeout", () => {
      const handler = vi.fn();
      manager.on("session:timeout", handler);

      const id = manager.createSession(makeConfig({ timeoutMinutes: 10 }));
      manager.startSession(id);

      vi.advanceTimersByTime(5 * 60 * 1000);
      manager.completeSession(id, { tokensUsed: 0, cost: 0 });

      vi.advanceTimersByTime(10 * 60 * 1000);
      expect(handler).not.toHaveBeenCalled();
    });

    it("does not set timeout when timeoutMinutes is 0", () => {
      const handler = vi.fn();
      manager.on("session:timeout", handler);

      const id = manager.createSession(makeConfig({ timeoutMinutes: 0 }));
      manager.startSession(id);

      vi.advanceTimersByTime(60 * 60 * 1000); // 1 hour
      expect(handler).not.toHaveBeenCalled();

      const session = manager.getSession(id);
      expect(session!.status).toBe("running");
    });
  });

  // ── dispose ────────────────────────────────────────

  describe("dispose", () => {
    it("clears all sessions and timers", () => {
      const id = manager.createSession(makeConfig({ timeoutMinutes: 5 }));
      manager.startSession(id);

      manager.dispose();

      expect(manager.getAllSessions()).toHaveLength(0);
    });
  });
});
