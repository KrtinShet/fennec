/**
 * SessionManager — fresh agent session lifecycle management.
 *
 * Every task gets a NEW agent session with pre-compiled context, preventing
 * context window exhaustion. Manages session state transitions, timeout
 * supervision, retry logic with model tier escalation, and metrics tracking.
 */

import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import pino from "pino";
import type { Logger } from "../logger.js";

// ── Types ──────────────────────────────────────────────

export interface SessionConfig {
  taskId: string;
  projectId: string;
  projectPath: string;
  role: string;
  compiledContext: string;
  modelTier: "light" | "standard" | "heavy";
  timeoutMinutes: number;
  maxRetries: number;
}

export type SessionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "stuck"
  | "timeout";

export interface SessionState {
  id: string;
  taskId: string;
  projectId: string;
  projectPath: string;
  status: SessionStatus;
  role: string;
  modelTier: string;
  compiledContext: string;
  startedAt: Date | null;
  completedAt: Date | null;
  tokensUsed: number;
  cost: number;
  retryCount: number;
  maxRetries: number;
  timeoutMinutes: number;
  error?: string;
}

export interface SessionResult {
  tokensUsed: number;
  cost: number;
  output?: string;
}

export interface SessionManagerDeps {
  log?: Logger;
}

// ── Model tier escalation order ─────────────────────────

const MODEL_TIER_ESCALATION: Record<string, string> = {
  light: "standard",
  standard: "heavy",
  heavy: "heavy", // Already at max
};

// ── SessionManager ──────────────────────────────────────

export class SessionManager extends EventEmitter {
  private sessions = new Map<string, SessionState>();
  private timeouts = new Map<string, ReturnType<typeof setTimeout>>();
  private log: Logger;

  constructor(deps?: SessionManagerDeps) {
    super();
    this.log = deps?.log ?? pino({ name: "session-manager", level: "info" });
  }

  /**
   * Create a new session for a task. Returns the session ID.
   * The session starts in "pending" state until startSession() is called.
   */
  createSession(config: SessionConfig): string {
    const id = randomUUID();

    const state: SessionState = {
      id,
      taskId: config.taskId,
      projectId: config.projectId,
      projectPath: config.projectPath,
      status: "pending",
      role: config.role,
      modelTier: config.modelTier,
      compiledContext: config.compiledContext,
      startedAt: null,
      completedAt: null,
      tokensUsed: 0,
      cost: 0,
      retryCount: 0,
      maxRetries: config.maxRetries,
      timeoutMinutes: config.timeoutMinutes,
    };

    this.sessions.set(id, state);
    this.log.info({ sessionId: id, taskId: config.taskId, role: config.role, modelTier: config.modelTier }, "Session created");
    this.emit("session:created", { sessionId: id, taskId: config.taskId });

    return id;
  }

  /**
   * Transition a session to "running" and start timeout supervision.
   */
  startSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (session.status !== "pending") {
      throw new Error(`Cannot start session in status: ${session.status}`);
    }

    session.status = "running";
    session.startedAt = new Date();

    // Set up timeout supervision
    if (session.timeoutMinutes > 0) {
      const timeoutMs = session.timeoutMinutes * 60 * 1000;
      const timer = setTimeout(() => {
        this.timeoutSession(sessionId);
      }, timeoutMs);
      this.timeouts.set(sessionId, timer);
    }

    this.log.info(
      { sessionId, taskId: session.taskId, timeoutMinutes: session.timeoutMinutes },
      "Session started",
    );
    this.emit("session:started", { sessionId, taskId: session.taskId });
  }

  /**
   * Mark a session as completed with final metrics.
   */
  completeSession(sessionId: string, result: SessionResult): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    session.status = "completed";
    session.completedAt = new Date();
    session.tokensUsed = result.tokensUsed;
    session.cost = result.cost;

    this.clearTimeout(sessionId);

    this.log.info(
      { sessionId, taskId: session.taskId, tokensUsed: result.tokensUsed, cost: result.cost },
      "Session completed",
    );
    this.emit("session:completed", {
      sessionId,
      taskId: session.taskId,
      tokensUsed: result.tokensUsed,
      cost: result.cost,
    });
  }

  /**
   * Mark a session as failed. If retries are available, escalates the model
   * tier and returns the new tier for the caller to use when retrying.
   * Returns null if no retries remain.
   */
  failSession(sessionId: string, error: string): { shouldRetry: boolean; newModelTier?: string } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    this.clearTimeout(sessionId);
    session.retryCount += 1;
    session.error = error;

    if (session.retryCount <= session.maxRetries) {
      // Escalate model tier
      const newTier = MODEL_TIER_ESCALATION[session.modelTier] ?? session.modelTier;
      session.modelTier = newTier;
      session.status = "pending";
      session.startedAt = null;
      session.completedAt = null;

      this.log.warn(
        { sessionId, taskId: session.taskId, retryCount: session.retryCount, maxRetries: session.maxRetries, newModelTier: newTier, error },
        "Session failed, retrying with escalated model tier",
      );
      this.emit("session:retry", {
        sessionId,
        taskId: session.taskId,
        retryCount: session.retryCount,
        newModelTier: newTier,
      });

      return { shouldRetry: true, newModelTier: newTier };
    }

    session.status = "failed";
    session.completedAt = new Date();

    this.log.error(
      { sessionId, taskId: session.taskId, retryCount: session.retryCount, error },
      "Session failed permanently, no retries remaining",
    );
    this.emit("session:failed", { sessionId, taskId: session.taskId, error });

    return { shouldRetry: false };
  }

  /**
   * Mark a session as stuck (detected by external StuckDetector).
   */
  markStuck(sessionId: string, reason: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    session.status = "stuck";
    session.error = reason;
    this.clearTimeout(sessionId);

    this.log.warn(
      { sessionId, taskId: session.taskId, reason },
      "Session marked as stuck",
    );
    this.emit("session:stuck", { sessionId, taskId: session.taskId, reason });
  }

  /**
   * Get a session by ID.
   */
  getSession(sessionId: string): SessionState | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get all sessions for a given task.
   */
  getSessionsByTask(taskId: string): SessionState[] {
    const results: SessionState[] = [];
    for (const session of this.sessions.values()) {
      if (session.taskId === taskId) {
        results.push(session);
      }
    }
    return results;
  }

  /**
   * Get all sessions currently in "running" status.
   */
  getActiveSessions(): SessionState[] {
    const results: SessionState[] = [];
    for (const session of this.sessions.values()) {
      if (session.status === "running") {
        results.push(session);
      }
    }
    return results;
  }

  /**
   * Get all sessions tracked by the manager.
   */
  getAllSessions(): SessionState[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Remove a session from tracking (after it has been persisted elsewhere).
   */
  removeSession(sessionId: string): void {
    this.clearTimeout(sessionId);
    this.sessions.delete(sessionId);
  }

  /**
   * Clean up all sessions and timers.
   */
  dispose(): void {
    for (const timer of this.timeouts.values()) {
      clearTimeout(timer);
    }
    this.timeouts.clear();
    this.sessions.clear();
    this.removeAllListeners();
    this.log.info("SessionManager disposed");
  }

  // ── Internal ─────────────────────────────────────────

  private timeoutSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session || session.status !== "running") return;

    session.status = "timeout";
    session.completedAt = new Date();
    session.error = `Session timed out after ${session.timeoutMinutes} minutes`;

    this.log.warn(
      { sessionId, taskId: session.taskId, timeoutMinutes: session.timeoutMinutes },
      "Session timed out",
    );
    this.emit("session:timeout", { sessionId, taskId: session.taskId });
  }

  private clearTimeout(sessionId: string): void {
    const timer = this.timeouts.get(sessionId);
    if (timer) {
      clearTimeout(timer);
      this.timeouts.delete(sessionId);
    }
  }
}
