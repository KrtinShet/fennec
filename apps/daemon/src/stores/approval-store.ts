/**
 * ApprovalStore — persistence layer for approval gates.
 *
 * Defines the store interface and a placeholder Drizzle implementation
 * targeting an `approval_gates` table.
 */

// ── Types ────────────────────────────────────────────────

export type ApprovalStatus = "pending" | "approved" | "rejected";
export type ApprovalType = "file_change" | "deployment" | "cost" | "security" | "custom";

export interface ApprovalGate {
  id: string;
  projectId: string;
  taskId: string | null;
  type: ApprovalType;
  status: ApprovalStatus;
  title: string;
  description: string | null;
  filePaths: string[];
  requestedBy: string;
  reviewedBy: string | null;
  reviewNotes: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalFilter {
  projectId?: string;
  taskId?: string;
  status?: ApprovalStatus;
  type?: ApprovalType;
  limit?: number;
  offset?: number;
}

// ── Interface ────────────────────────────────────────────

export interface ApprovalStore {
  create(data: {
    projectId: string;
    taskId?: string | null;
    type: ApprovalType;
    status: ApprovalStatus;
    title: string;
    description?: string | null;
    filePaths: string[];
    requestedBy: string;
    metadata?: Record<string, unknown>;
  }): Promise<ApprovalGate>;

  get(id: string): Promise<ApprovalGate | null>;

  update(
    id: string,
    data: Partial<Pick<ApprovalGate, "status" | "reviewedBy" | "reviewNotes" | "metadata">>,
  ): Promise<ApprovalGate | null>;

  list(filter?: ApprovalFilter): Promise<ApprovalGate[]>;

  countPending(projectId?: string): Promise<Record<ApprovalType, number>>;
}

// ── Placeholder Drizzle implementation ───────────────────

export class DrizzleApprovalStore implements ApprovalStore {
  private gates = new Map<string, ApprovalGate>();

  async create(data: {
    projectId: string;
    taskId?: string | null;
    type: ApprovalType;
    status: ApprovalStatus;
    title: string;
    description?: string | null;
    filePaths: string[];
    requestedBy: string;
    metadata?: Record<string, unknown>;
  }): Promise<ApprovalGate> {
    const now = new Date().toISOString();
    const gate: ApprovalGate = {
      id: crypto.randomUUID(),
      projectId: data.projectId,
      taskId: data.taskId ?? null,
      type: data.type,
      status: data.status,
      title: data.title,
      description: data.description ?? null,
      filePaths: data.filePaths,
      requestedBy: data.requestedBy,
      reviewedBy: null,
      reviewNotes: null,
      metadata: data.metadata ?? {},
      createdAt: now,
      updatedAt: now,
    };
    this.gates.set(gate.id, gate);
    return gate;
  }

  async get(id: string): Promise<ApprovalGate | null> {
    return this.gates.get(id) ?? null;
  }

  async update(
    id: string,
    data: Partial<Pick<ApprovalGate, "status" | "reviewedBy" | "reviewNotes" | "metadata">>,
  ): Promise<ApprovalGate | null> {
    const existing = this.gates.get(id);
    if (!existing) return null;
    const updated: ApprovalGate = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.gates.set(id, updated);
    return updated;
  }

  async list(filter?: ApprovalFilter): Promise<ApprovalGate[]> {
    let results = Array.from(this.gates.values());
    if (filter?.projectId) results = results.filter((g) => g.projectId === filter.projectId);
    if (filter?.taskId) results = results.filter((g) => g.taskId === filter.taskId);
    if (filter?.status) results = results.filter((g) => g.status === filter.status);
    if (filter?.type) results = results.filter((g) => g.type === filter.type);
    const offset = filter?.offset ?? 0;
    const limit = filter?.limit ?? 100;
    return results.slice(offset, offset + limit);
  }

  async countPending(projectId?: string): Promise<Record<ApprovalType, number>> {
    const counts: Record<ApprovalType, number> = {
      file_change: 0,
      deployment: 0,
      cost: 0,
      security: 0,
      custom: 0,
    };
    for (const gate of this.gates.values()) {
      if (gate.status !== "pending") continue;
      if (projectId && gate.projectId !== projectId) continue;
      counts[gate.type]++;
    }
    return counts;
  }
}
