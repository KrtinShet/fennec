/**
 * StuckDetector — detects when an agent session is stuck.
 *
 * Monitors agent sessions for:
 * - Hard timeout: force kill after exceeding maximum time
 * - Soft timeout: warn when approaching time limits
 * - Idle timeout: no activity for too long
 * - Error loops: same error repeated N times
 * - Dispatch limit: too many retries for a single task
 * - Token limit: exceeded token budget
 *
 * Each detection returns a recommended action:
 * - warn: emit a warning event
 * - escalate_model: try with a more capable model
 * - retry: restart the session
 * - kill: force terminate the session
 * - human_intervention: require manual review
 */

import pino from "pino";
import type { Logger } from "../logger.js";

// ── Types ──────────────────────────────────────────────

export interface StuckDetectorConfig {
  softTimeoutMinutes: number;     // Warning threshold (default: 10)
  idleTimeoutMinutes: number;     // No activity threshold (default: 5)
  hardTimeoutMinutes: number;     // Force kill threshold (default: 30)
  maxDispatchesPerTask: number;   // Max retry dispatches (default: 3)
  maxLoopDetections: number;      // Same error repeated N times (default: 3)
  tokenBudget?: number;           // Max tokens per task (optional)
}

export interface TaskMetrics {
  taskId: string;
  sessionId: string;
  startedAt: Date;
  lastActivityAt: Date;
  dispatchCount: number;
  errors: string[];
  tokensConsumed: number;
}

export type StuckReason =
  | "timeout_soft"
  | "timeout_hard"
  | "idle"
  | "error_loop"
  | "dispatch_limit"
  | "token_limit";

export type StuckAction =
  | "warn"
  | "escalate_model"
  | "retry"
  | "kill"
  | "human_intervention";

export interface StuckCheckResult {
  stuck: boolean;
  reason?: StuckReason;
  action?: StuckAction;
  details?: string;
}

export interface StuckDetectorDeps {
  log?: Logger;
}

// ── Default config ─────────────────────────────────────

export const DEFAULT_STUCK_CONFIG: StuckDetectorConfig = {
  softTimeoutMinutes: 10,
  idleTimeoutMinutes: 5,
  hardTimeoutMinutes: 30,
  maxDispatchesPerTask: 3,
  maxLoopDetections: 3,
};

// ── StuckDetector ──────────────────────────────────────

export class StuckDetector {
  private metrics = new Map<string, TaskMetrics>();
  private config: StuckDetectorConfig;
  private log: Logger;

  constructor(config?: Partial<StuckDetectorConfig>, deps?: StuckDetectorDeps) {
    this.config = { ...DEFAULT_STUCK_CONFIG, ...config };
    this.log = deps?.log ?? pino({ name: "stuck-detector", level: "info" });
  }

  /**
   * Initialize tracking for a task.
   */
  track(taskId: string, sessionId: string): void {
    const now = new Date();
    this.metrics.set(taskId, {
      taskId,
      sessionId,
      startedAt: now,
      lastActivityAt: now,
      dispatchCount: 1,
      errors: [],
      tokensConsumed: 0,
    });
    this.log.debug({ taskId, sessionId }, "Tracking task for stuck detection");
  }

  /**
   * Record activity from an agent — resets the idle timer.
   */
  recordActivity(taskId: string, sessionId?: string): void {
    const m = this.metrics.get(taskId);
    if (!m) return;

    m.lastActivityAt = new Date();
    if (sessionId) {
      m.sessionId = sessionId;
    }
  }

  /**
   * Record an error encountered during execution.
   * Keeps last N errors for loop detection.
   */
  recordError(taskId: string, error: string): void {
    const m = this.metrics.get(taskId);
    if (!m) return;

    m.errors.push(error);

    // Keep only recent errors to bound memory
    const maxHistory = this.config.maxLoopDetections * 2;
    if (m.errors.length > maxHistory) {
      m.errors = m.errors.slice(-maxHistory);
    }

    this.log.debug({ taskId, errorCount: m.errors.length }, "Error recorded for stuck detection");
  }

  /**
   * Record a new dispatch (retry) for a task.
   */
  recordDispatch(taskId: string, sessionId: string): void {
    const m = this.metrics.get(taskId);
    if (!m) return;

    m.dispatchCount += 1;
    m.sessionId = sessionId;
    m.lastActivityAt = new Date();

    this.log.debug({ taskId, sessionId, dispatchCount: m.dispatchCount }, "Dispatch recorded");
  }

  /**
   * Record token consumption for budget tracking.
   */
  recordTokens(taskId: string, tokens: number): void {
    const m = this.metrics.get(taskId);
    if (!m) return;

    m.tokensConsumed += tokens;
  }

  /**
   * Check if a task is stuck. Returns the reason and recommended action.
   */
  check(taskId: string): StuckCheckResult {
    const m = this.metrics.get(taskId);
    if (!m) return { stuck: false };

    const now = Date.now();
    const elapsedMinutes = (now - m.startedAt.getTime()) / 60_000;
    const idleMinutes = (now - m.lastActivityAt.getTime()) / 60_000;

    // Check priority order: hard timeout > dispatch limit > error loop > idle > token limit > soft timeout

    // 1. Hard timeout — force kill
    if (elapsedMinutes > this.config.hardTimeoutMinutes) {
      this.log.warn(
        { taskId, elapsedMinutes, hardTimeout: this.config.hardTimeoutMinutes },
        "Hard timeout exceeded",
      );
      return {
        stuck: true,
        reason: "timeout_hard",
        action: "kill",
        details: `Task running for ${Math.round(elapsedMinutes)} minutes (hard limit: ${this.config.hardTimeoutMinutes})`,
      };
    }

    // 2. Dispatch limit — too many retries, need human review
    if (m.dispatchCount > this.config.maxDispatchesPerTask) {
      this.log.warn(
        { taskId, dispatchCount: m.dispatchCount, limit: this.config.maxDispatchesPerTask },
        "Dispatch limit exceeded",
      );
      return {
        stuck: true,
        reason: "dispatch_limit",
        action: "human_intervention",
        details: `Task dispatched ${m.dispatchCount} times (limit: ${this.config.maxDispatchesPerTask})`,
      };
    }

    // 3. Error loop — same error repeated
    if (m.errors.length >= this.config.maxLoopDetections) {
      const recentErrors = m.errors.slice(-this.config.maxLoopDetections);
      const firstError = recentErrors[0];
      const allSame = firstError !== undefined && recentErrors.every((e) => e === firstError);
      if (allSame) {
        this.log.warn(
          { taskId, repeatedError: firstError, count: this.config.maxLoopDetections },
          "Error loop detected",
        );
        return {
          stuck: true,
          reason: "error_loop",
          action: "escalate_model",
          details: `Same error repeated ${this.config.maxLoopDetections} times: ${firstError}`,
        };
      }
    }

    // 4. Idle timeout — no activity
    if (idleMinutes > this.config.idleTimeoutMinutes) {
      this.log.warn(
        { taskId, idleMinutes, idleTimeout: this.config.idleTimeoutMinutes },
        "Idle timeout exceeded",
      );
      return {
        stuck: true,
        reason: "idle",
        action: "retry",
        details: `No activity for ${Math.round(idleMinutes)} minutes (limit: ${this.config.idleTimeoutMinutes})`,
      };
    }

    // 5. Token budget exceeded
    if (this.config.tokenBudget && m.tokensConsumed > this.config.tokenBudget) {
      this.log.warn(
        { taskId, tokensConsumed: m.tokensConsumed, budget: this.config.tokenBudget },
        "Token budget exceeded",
      );
      return {
        stuck: true,
        reason: "token_limit",
        action: "kill",
        details: `Consumed ${m.tokensConsumed} tokens (budget: ${this.config.tokenBudget})`,
      };
    }

    // 6. Soft timeout — warning only
    if (elapsedMinutes > this.config.softTimeoutMinutes) {
      this.log.debug(
        { taskId, elapsedMinutes, softTimeout: this.config.softTimeoutMinutes },
        "Soft timeout exceeded (warning)",
      );
      return {
        stuck: true,
        reason: "timeout_soft",
        action: "warn",
        details: `Task running for ${Math.round(elapsedMinutes)} minutes (soft limit: ${this.config.softTimeoutMinutes})`,
      };
    }

    return { stuck: false };
  }

  /**
   * Get metrics for a specific task.
   */
  getMetrics(taskId: string): TaskMetrics | undefined {
    return this.metrics.get(taskId);
  }

  /**
   * Get all tracked tasks and their metrics.
   */
  getAllMetrics(): TaskMetrics[] {
    return Array.from(this.metrics.values());
  }

  /**
   * Remove tracking for a completed/cancelled task.
   */
  cleanup(taskId: string): void {
    this.metrics.delete(taskId);
    this.log.debug({ taskId }, "Stopped tracking task");
  }

  /**
   * Clean up all tracked tasks.
   */
  dispose(): void {
    this.metrics.clear();
  }
}
