import type { ExecutionRequest } from "@fennec/types";

/**
 * Tracks active execution sessions for capacity management.
 * Full process lifecycle (spawn, monitor, kill) is implemented in E40-S04.
 */
export class ProcessManager {
  private activeSessions = new Map<string, { startedAt: number }>();
  private maxSessions: number;

  constructor(maxSessions?: number) {
    this.maxSessions =
      maxSessions ?? parseInt(process.env.GATEWAY_MAX_SESSIONS ?? "10", 10);
  }

  getActiveSessions(): number {
    return this.activeSessions.size;
  }

  getMaxSessions(): number {
    return this.maxSessions;
  }

  hasCapacity(): boolean {
    return this.activeSessions.size < this.maxSessions;
  }

  /**
   * Register a new execution session. Returns false if already registered (dedup).
   * Actual process spawning is handled by E40-S04.
   */
  registerSession(request: ExecutionRequest): boolean {
    if (this.activeSessions.has(request.requestId)) {
      return false; // Duplicate request — idempotent
    }
    this.activeSessions.set(request.requestId, { startedAt: Date.now() });
    return true;
  }

  /** Remove a session when execution completes. */
  removeSession(requestId: string): void {
    this.activeSessions.delete(requestId);
  }

  /** Check if a request ID is already registered (deduplication). */
  hasSession(requestId: string): boolean {
    return this.activeSessions.has(requestId);
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────

let _manager: ProcessManager | null = null;

export function getProcessManager(): ProcessManager {
  if (!_manager) {
    _manager = new ProcessManager();
  }
  return _manager;
}

/** Reset the singleton (for testing). */
export function resetProcessManager(): void {
  _manager = null;
}
