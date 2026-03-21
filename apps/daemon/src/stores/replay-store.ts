/**
 * ReplayStore — persistence layer for agent replay sessions.
 *
 * Defines the store interface and a placeholder Drizzle implementation
 * targeting an `agent_sessions_extended` table.
 */

// ── Types ────────────────────────────────────────────────

export type ReplayOutcome = "success" | "failure" | "timeout" | "cancelled";

export interface ToolCallRecord {
  toolName: string;
  args: Record<string, unknown>;
  result: Record<string, unknown> | null;
  timestamp: string;
}

export interface CostData {
  model: string;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

export interface ReplayRecord {
  id: string;
  sessionId: string;
  taskId: string | null;
  projectId: string | null;
  agentType: string;
  outcome: ReplayOutcome | null;
  toolCalls: ToolCallRecord[];
  costs: CostData[];
  totalCost: number;
  contextSnapshot: Record<string, unknown>;
  learnings: string[];
  startedAt: string;
  finishedAt: string | null;
}

export interface ReplayFilter {
  projectId?: string;
  agentType?: string;
  outcome?: ReplayOutcome;
  limit?: number;
  offset?: number;
}

// ── Interface ────────────────────────────────────────────

export interface ReplayStore {
  create(data: {
    sessionId: string;
    taskId?: string | null;
    projectId?: string | null;
    agentType: string;
    contextSnapshot: Record<string, unknown>;
  }): Promise<ReplayRecord>;

  get(sessionId: string): Promise<ReplayRecord | null>;

  update(
    sessionId: string,
    data: Partial<
      Pick<ReplayRecord, "outcome" | "toolCalls" | "costs" | "totalCost" | "learnings" | "finishedAt">
    >,
  ): Promise<ReplayRecord | null>;

  list(filter?: ReplayFilter): Promise<ReplayRecord[]>;

  getByTask(taskId: string): Promise<ReplayRecord[]>;
}

// ── Placeholder Drizzle implementation ───────────────────

export class DrizzleReplayStore implements ReplayStore {
  private records = new Map<string, ReplayRecord>();

  async create(data: {
    sessionId: string;
    taskId?: string | null;
    projectId?: string | null;
    agentType: string;
    contextSnapshot: Record<string, unknown>;
  }): Promise<ReplayRecord> {
    const record: ReplayRecord = {
      id: crypto.randomUUID(),
      sessionId: data.sessionId,
      taskId: data.taskId ?? null,
      projectId: data.projectId ?? null,
      agentType: data.agentType,
      outcome: null,
      toolCalls: [],
      costs: [],
      totalCost: 0,
      contextSnapshot: data.contextSnapshot,
      learnings: [],
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };
    this.records.set(data.sessionId, record);
    return record;
  }

  async get(sessionId: string): Promise<ReplayRecord | null> {
    return this.records.get(sessionId) ?? null;
  }

  async update(
    sessionId: string,
    data: Partial<
      Pick<ReplayRecord, "outcome" | "toolCalls" | "costs" | "totalCost" | "learnings" | "finishedAt">
    >,
  ): Promise<ReplayRecord | null> {
    const existing = this.records.get(sessionId);
    if (!existing) return null;
    const updated: ReplayRecord = { ...existing, ...data };
    this.records.set(sessionId, updated);
    return updated;
  }

  async list(filter?: ReplayFilter): Promise<ReplayRecord[]> {
    let results = Array.from(this.records.values());
    if (filter?.projectId) results = results.filter((r) => r.projectId === filter.projectId);
    if (filter?.agentType) results = results.filter((r) => r.agentType === filter.agentType);
    if (filter?.outcome) results = results.filter((r) => r.outcome === filter.outcome);
    const offset = filter?.offset ?? 0;
    const limit = filter?.limit ?? 100;
    return results.slice(offset, offset + limit);
  }

  async getByTask(taskId: string): Promise<ReplayRecord[]> {
    return Array.from(this.records.values()).filter((r) => r.taskId === taskId);
  }
}
