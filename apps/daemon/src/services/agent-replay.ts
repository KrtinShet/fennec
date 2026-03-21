/**
 * AgentReplay — records and replays agent session activity.
 *
 * Tracks tool calls, costs, and outcomes for each agent session.
 * Provides statistics aggregation and can auto-wire to the EventBus
 * to listen for task.completed/task.failed events.
 */

import type {
  CostData,
  ReplayFilter,
  ReplayOutcome,
  ReplayRecord,
  ReplayStore,
  ToolCallRecord,
} from "../stores/replay-store.js";

// ── Lightweight dependency interfaces ────────────────────

export interface EventBusLike {
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
  emit(event: string, data: Record<string, unknown>): Promise<void>;
}

// ── Types ────────────────────────────────────────────────

export interface ReplayStats {
  totalSessions: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  avgDurationMs: number;
  totalCost: number;
  topToolCalls: Array<{ toolName: string; count: number }>;
}

export interface ReplayStatsFilter {
  projectId?: string;
  agentType?: string;
}

export interface AgentReplayDeps {
  replayStore: ReplayStore;
  eventBus?: EventBusLike;
}

// ── In-flight session tracking ───────────────────────────

interface InFlightSession {
  sessionId: string;
  toolCalls: ToolCallRecord[];
  costs: CostData[];
  totalCost: number;
  startedAt: number;
}

// ── AgentReplay ──────────────────────────────────────────

export class AgentReplay {
  private readonly store: ReplayStore;
  private readonly eventBus: EventBusLike | undefined;
  private readonly inFlight = new Map<string, InFlightSession>();

  constructor(deps: AgentReplayDeps) {
    this.store = deps.replayStore;
    this.eventBus = deps.eventBus;
  }

  /**
   * Begin tracking a new agent session.
   */
  async startRecording(
    sessionId: string,
    agentType: string,
    contextSnapshot: Record<string, unknown>,
  ): Promise<ReplayRecord> {
    const record = await this.store.create({
      sessionId,
      agentType,
      contextSnapshot,
      projectId: (contextSnapshot["projectId"] as string) ?? null,
      taskId: (contextSnapshot["taskId"] as string) ?? null,
    });

    this.inFlight.set(sessionId, {
      sessionId,
      toolCalls: [],
      costs: [],
      totalCost: 0,
      startedAt: Date.now(),
    });

    return record;
  }

  /**
   * Log a tool call within a session.
   */
  recordToolCall(
    sessionId: string,
    toolName: string,
    args: Record<string, unknown>,
    result?: Record<string, unknown>,
  ): void {
    const session = this.inFlight.get(sessionId);
    if (!session) return;

    session.toolCalls.push({
      toolName,
      args,
      result: result ?? null,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Accumulate cost data for a session.
   */
  recordCost(sessionId: string, costData: CostData): void {
    const session = this.inFlight.get(sessionId);
    if (!session) return;

    session.costs.push(costData);
    session.totalCost += costData.cost;
  }

  /**
   * Finish recording and persist the full replay.
   */
  async finishRecording(
    sessionId: string,
    outcome: ReplayOutcome,
    learnings?: string[],
  ): Promise<ReplayRecord | null> {
    const session = this.inFlight.get(sessionId);
    if (!session) return null;

    const updated = await this.store.update(sessionId, {
      outcome,
      toolCalls: session.toolCalls,
      costs: session.costs,
      totalCost: session.totalCost,
      learnings: learnings ?? [],
      finishedAt: new Date().toISOString(),
    });

    this.inFlight.delete(sessionId);

    if (updated) {
      await this.eventBus?.emit("replay.finished", {
        sessionId,
        outcome,
        totalCost: session.totalCost,
        toolCallCount: session.toolCalls.length,
        durationMs: Date.now() - session.startedAt,
      });
    }

    return updated;
  }

  /**
   * Retrieve a full replay record.
   */
  async getReplay(sessionId: string): Promise<ReplayRecord | null> {
    return this.store.get(sessionId);
  }

  /**
   * Compute aggregate statistics across sessions.
   */
  async getStats(filter?: ReplayStatsFilter): Promise<ReplayStats> {
    const replayFilter: ReplayFilter = {
      projectId: filter?.projectId,
      agentType: filter?.agentType,
      limit: 10_000, // reasonable upper bound for stats
    };

    const records = await this.store.list(replayFilter);

    const completed = records.filter((r) => r.outcome !== null);
    const successCount = completed.filter((r) => r.outcome === "success").length;
    const failureCount = completed.filter((r) => r.outcome === "failure").length;

    // Average duration from records that have both start and finish timestamps
    let totalDurationMs = 0;
    let durationCount = 0;
    for (const r of completed) {
      if (r.finishedAt) {
        const duration = new Date(r.finishedAt).getTime() - new Date(r.startedAt).getTime();
        if (duration > 0) {
          totalDurationMs += duration;
          durationCount++;
        }
      }
    }

    // Top tool calls
    const toolCounts = new Map<string, number>();
    for (const r of records) {
      for (const tc of r.toolCalls) {
        toolCounts.set(tc.toolName, (toolCounts.get(tc.toolName) ?? 0) + 1);
      }
    }
    const topToolCalls = Array.from(toolCounts.entries())
      .map(([toolName, count]) => ({ toolName, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const totalCost = records.reduce((sum, r) => sum + r.totalCost, 0);

    return {
      totalSessions: records.length,
      successCount,
      failureCount,
      successRate: completed.length > 0 ? successCount / completed.length : 0,
      avgDurationMs: durationCount > 0 ? totalDurationMs / durationCount : 0,
      totalCost,
      topToolCalls,
    };
  }

  /**
   * Auto-wire to EventBus to listen for task completion/failure events.
   *
   * When a task.completed or task.failed event is received, the corresponding
   * in-flight session (matched by sessionId in the event data) is finished.
   */
  autoWire(): void {
    if (!this.eventBus) return;

    this.eventBus.on("task.completed", (data) => {
      const sessionId = data["sessionId"] as string | undefined;
      if (sessionId && this.inFlight.has(sessionId)) {
        void this.finishRecording(sessionId, "success", (data["learnings"] as string[]) ?? undefined);
      }
    });

    this.eventBus.on("task.failed", (data) => {
      const sessionId = data["sessionId"] as string | undefined;
      if (sessionId && this.inFlight.has(sessionId)) {
        const reason = (data["reason"] as string) ?? "unknown";
        void this.finishRecording(sessionId, "failure", [reason]);
      }
    });
  }
}
