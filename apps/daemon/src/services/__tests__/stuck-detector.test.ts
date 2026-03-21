import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  StuckDetector,
  DEFAULT_STUCK_CONFIG,
  type StuckDetectorConfig,
} from "../stuck-detector.js";

// ── Tests ──────────────────────────────────────────────

describe("StuckDetector", () => {
  let detector: StuckDetector;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    detector?.dispose();
    vi.useRealTimers();
  });

  // ── Default config ─────────────────────────────────

  describe("DEFAULT_STUCK_CONFIG", () => {
    it("has sensible defaults", () => {
      expect(DEFAULT_STUCK_CONFIG.softTimeoutMinutes).toBe(10);
      expect(DEFAULT_STUCK_CONFIG.idleTimeoutMinutes).toBe(5);
      expect(DEFAULT_STUCK_CONFIG.hardTimeoutMinutes).toBe(30);
      expect(DEFAULT_STUCK_CONFIG.maxDispatchesPerTask).toBe(3);
      expect(DEFAULT_STUCK_CONFIG.maxLoopDetections).toBe(3);
    });
  });

  // ── track ──────────────────────────────────────────

  describe("track", () => {
    it("initializes metrics for a task", () => {
      detector = new StuckDetector();
      detector.track("task-1", "session-1");

      const metrics = detector.getMetrics("task-1");
      expect(metrics).toBeDefined();
      expect(metrics!.taskId).toBe("task-1");
      expect(metrics!.sessionId).toBe("session-1");
      expect(metrics!.dispatchCount).toBe(1);
      expect(metrics!.errors).toEqual([]);
      expect(metrics!.tokensConsumed).toBe(0);
    });
  });

  // ── check — not stuck ─────────────────────────────

  describe("check — not stuck", () => {
    it("returns stuck: false for a freshly tracked task", () => {
      detector = new StuckDetector();
      detector.track("task-1", "session-1");

      const result = detector.check("task-1");

      expect(result.stuck).toBe(false);
    });

    it("returns stuck: false for unknown task ID", () => {
      detector = new StuckDetector();

      const result = detector.check("nonexistent");

      expect(result.stuck).toBe(false);
    });
  });

  // ── check — hard timeout ──────────────────────────

  describe("check — hard timeout", () => {
    it("detects hard timeout and recommends kill", () => {
      detector = new StuckDetector({ hardTimeoutMinutes: 30 });
      detector.track("task-1", "session-1");

      // Advance past hard timeout
      vi.advanceTimersByTime(31 * 60 * 1000);
      detector.recordActivity("task-1"); // Keep activity fresh to avoid idle detection

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("timeout_hard");
      expect(result.action).toBe("kill");
      expect(result.details).toContain("31");
    });
  });

  // ── check — soft timeout ──────────────────────────

  describe("check — soft timeout", () => {
    it("detects soft timeout and recommends warn", () => {
      detector = new StuckDetector({ softTimeoutMinutes: 10, hardTimeoutMinutes: 30 });
      detector.track("task-1", "session-1");

      // Advance past soft but not hard timeout
      vi.advanceTimersByTime(11 * 60 * 1000);
      detector.recordActivity("task-1"); // Keep activity fresh

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("timeout_soft");
      expect(result.action).toBe("warn");
    });
  });

  // ── check — idle timeout ──────────────────────────

  describe("check — idle timeout", () => {
    it("detects idle timeout and recommends retry", () => {
      detector = new StuckDetector({ idleTimeoutMinutes: 5, softTimeoutMinutes: 60 });
      detector.track("task-1", "session-1");

      // Advance past idle timeout
      vi.advanceTimersByTime(6 * 60 * 1000);

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("idle");
      expect(result.action).toBe("retry");
    });

    it("resets idle timer on recordActivity", () => {
      detector = new StuckDetector({ idleTimeoutMinutes: 5, softTimeoutMinutes: 60 });
      detector.track("task-1", "session-1");

      // Advance 4 minutes, record activity, then advance 4 more
      vi.advanceTimersByTime(4 * 60 * 1000);
      detector.recordActivity("task-1");
      vi.advanceTimersByTime(4 * 60 * 1000);

      const result = detector.check("task-1");

      expect(result.stuck).toBe(false);
    });
  });

  // ── check — dispatch limit ────────────────────────

  describe("check — dispatch limit", () => {
    it("detects dispatch limit exceeded and recommends human intervention", () => {
      detector = new StuckDetector({ maxDispatchesPerTask: 3, softTimeoutMinutes: 60 });
      detector.track("task-1", "session-1");

      // Record multiple dispatches
      detector.recordDispatch("task-1", "session-2");
      detector.recordDispatch("task-1", "session-3");
      detector.recordDispatch("task-1", "session-4"); // Now at 4, exceeds limit of 3

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("dispatch_limit");
      expect(result.action).toBe("human_intervention");
    });
  });

  // ── check — error loop ────────────────────────────

  describe("check — error loop", () => {
    it("detects repeated errors and recommends escalate_model", () => {
      detector = new StuckDetector({
        maxLoopDetections: 3,
        softTimeoutMinutes: 60,
        idleTimeoutMinutes: 60,
      });
      detector.track("task-1", "session-1");

      detector.recordError("task-1", "Build failed: missing import");
      detector.recordError("task-1", "Build failed: missing import");
      detector.recordError("task-1", "Build failed: missing import");
      detector.recordActivity("task-1"); // Keep activity fresh

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("error_loop");
      expect(result.action).toBe("escalate_model");
      expect(result.details).toContain("Build failed: missing import");
    });

    it("does not trigger on different errors", () => {
      detector = new StuckDetector({
        maxLoopDetections: 3,
        softTimeoutMinutes: 60,
        idleTimeoutMinutes: 60,
      });
      detector.track("task-1", "session-1");

      detector.recordError("task-1", "Error A");
      detector.recordError("task-1", "Error B");
      detector.recordError("task-1", "Error C");
      detector.recordActivity("task-1");

      const result = detector.check("task-1");

      // Different errors = not a loop, but might still be soft timeout etc.
      expect(result.reason).not.toBe("error_loop");
    });

    it("bounds error history to prevent unbounded growth", () => {
      detector = new StuckDetector({ maxLoopDetections: 3 });
      detector.track("task-1", "session-1");

      // Record 100 different errors
      for (let i = 0; i < 100; i++) {
        detector.recordError("task-1", `Error ${i}`);
      }

      const metrics = detector.getMetrics("task-1");
      // Should be bounded (maxLoopDetections * 2 = 6)
      expect(metrics!.errors.length).toBeLessThanOrEqual(6);
    });
  });

  // ── check — token limit ───────────────────────────

  describe("check — token limit", () => {
    it("detects token budget exceeded and recommends kill", () => {
      detector = new StuckDetector({
        tokenBudget: 100_000,
        softTimeoutMinutes: 60,
        idleTimeoutMinutes: 60,
      });
      detector.track("task-1", "session-1");
      detector.recordActivity("task-1");

      detector.recordTokens("task-1", 150_000);

      const result = detector.check("task-1");

      expect(result.stuck).toBe(true);
      expect(result.reason).toBe("token_limit");
      expect(result.action).toBe("kill");
    });

    it("does not trigger when no token budget is set", () => {
      detector = new StuckDetector({ softTimeoutMinutes: 60, idleTimeoutMinutes: 60 });
      detector.track("task-1", "session-1");
      detector.recordActivity("task-1");

      detector.recordTokens("task-1", 999_999_999);

      const result = detector.check("task-1");

      expect(result.reason).not.toBe("token_limit");
    });
  });

  // ── Priority order ────────────────────────────────

  describe("check — priority order", () => {
    it("hard timeout takes priority over all other checks", () => {
      detector = new StuckDetector({
        hardTimeoutMinutes: 1,
        softTimeoutMinutes: 0.5,
        idleTimeoutMinutes: 0.5,
        maxDispatchesPerTask: 1,
        maxLoopDetections: 1,
        tokenBudget: 100,
      });
      detector.track("task-1", "session-1");

      // Trigger all conditions
      detector.recordDispatch("task-1", "session-2"); // dispatch limit
      detector.recordError("task-1", "error");         // error loop
      detector.recordTokens("task-1", 200);            // token limit
      vi.advanceTimersByTime(2 * 60 * 1000);           // hard + soft + idle

      const result = detector.check("task-1");

      expect(result.reason).toBe("timeout_hard");
    });

    it("dispatch limit takes priority over error loop", () => {
      detector = new StuckDetector({
        hardTimeoutMinutes: 999,
        softTimeoutMinutes: 999,
        idleTimeoutMinutes: 999,
        maxDispatchesPerTask: 2,
        maxLoopDetections: 2,
      });
      detector.track("task-1", "session-1");
      detector.recordActivity("task-1");

      detector.recordDispatch("task-1", "session-2");
      detector.recordDispatch("task-1", "session-3"); // exceeds limit of 2

      detector.recordError("task-1", "same error");
      detector.recordError("task-1", "same error");

      const result = detector.check("task-1");

      expect(result.reason).toBe("dispatch_limit");
    });
  });

  // ── recordDispatch ────────────────────────────────

  describe("recordDispatch", () => {
    it("increments dispatch count and updates session ID", () => {
      detector = new StuckDetector();
      detector.track("task-1", "session-1");

      detector.recordDispatch("task-1", "session-2");

      const metrics = detector.getMetrics("task-1");
      expect(metrics!.dispatchCount).toBe(2); // 1 from track + 1 from dispatch
      expect(metrics!.sessionId).toBe("session-2");
    });

    it("no-ops for unknown task", () => {
      detector = new StuckDetector();

      // Should not throw
      expect(() => detector.recordDispatch("nonexistent", "s1")).not.toThrow();
    });
  });

  // ── recordTokens ──────────────────────────────────

  describe("recordTokens", () => {
    it("accumulates token consumption", () => {
      detector = new StuckDetector();
      detector.track("task-1", "session-1");

      detector.recordTokens("task-1", 5000);
      detector.recordTokens("task-1", 3000);

      const metrics = detector.getMetrics("task-1");
      expect(metrics!.tokensConsumed).toBe(8000);
    });
  });

  // ── cleanup ────────────────────────────────────────

  describe("cleanup", () => {
    it("removes tracking for a task", () => {
      detector = new StuckDetector();
      detector.track("task-1", "session-1");

      detector.cleanup("task-1");

      expect(detector.getMetrics("task-1")).toBeUndefined();
    });
  });

  // ── getAllMetrics ──────────────────────────────────

  describe("getAllMetrics", () => {
    it("returns all tracked tasks", () => {
      detector = new StuckDetector();
      detector.track("task-1", "s1");
      detector.track("task-2", "s2");
      detector.track("task-3", "s3");

      const all = detector.getAllMetrics();
      expect(all).toHaveLength(3);
    });
  });
});
