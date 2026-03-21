/**
 * FeedbackStore — persistence layer for feedback items.
 *
 * Defines the store interface and a placeholder Drizzle implementation
 * targeting a `feedback_items` table.
 */

// ── Types ────────────────────────────────────────────────

export type FeedbackCategory = "bug" | "feature" | "improvement" | "question" | "noise";
export type FeedbackStatus = "new" | "triaged" | "accepted" | "rejected" | "resolved";
export type FeedbackSource = "github" | "slack" | "email" | "api" | "internal";

export interface FeedbackItem {
  id: string;
  projectId: string;
  source: FeedbackSource;
  category: FeedbackCategory;
  status: FeedbackStatus;
  content: string;
  title: string;
  priority: "low" | "medium" | "high";
  confidence: number;
  metadata: Record<string, unknown>;
  taskId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackFilter {
  projectId?: string;
  source?: FeedbackSource;
  status?: FeedbackStatus;
  category?: FeedbackCategory;
  limit?: number;
  offset?: number;
}

// ── Interface ────────────────────────────────────────────

export interface FeedbackStore {
  create(data: {
    projectId: string;
    source: FeedbackSource;
    category: FeedbackCategory;
    status: FeedbackStatus;
    content: string;
    title: string;
    priority: "low" | "medium" | "high";
    confidence: number;
    metadata?: Record<string, unknown>;
    taskId?: string | null;
  }): Promise<FeedbackItem>;

  get(id: string): Promise<FeedbackItem | null>;

  update(
    id: string,
    data: Partial<Pick<FeedbackItem, "status" | "category" | "priority" | "taskId" | "metadata">>,
  ): Promise<FeedbackItem | null>;

  list(filter?: FeedbackFilter): Promise<FeedbackItem[]>;

  delete(id: string): Promise<boolean>;
}

// ── Placeholder Drizzle implementation ───────────────────
// Replace with real Drizzle queries once the feedback_items schema is added to @fennec/db.

export class DrizzleFeedbackStore implements FeedbackStore {
  private items = new Map<string, FeedbackItem>();

  async create(data: {
    projectId: string;
    source: FeedbackSource;
    category: FeedbackCategory;
    status: FeedbackStatus;
    content: string;
    title: string;
    priority: "low" | "medium" | "high";
    confidence: number;
    metadata?: Record<string, unknown>;
    taskId?: string | null;
  }): Promise<FeedbackItem> {
    const now = new Date().toISOString();
    const item: FeedbackItem = {
      id: crypto.randomUUID(),
      projectId: data.projectId,
      source: data.source,
      category: data.category,
      status: data.status,
      content: data.content,
      title: data.title,
      priority: data.priority,
      confidence: data.confidence,
      metadata: data.metadata ?? {},
      taskId: data.taskId ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.items.set(item.id, item);
    return item;
  }

  async get(id: string): Promise<FeedbackItem | null> {
    return this.items.get(id) ?? null;
  }

  async update(
    id: string,
    data: Partial<Pick<FeedbackItem, "status" | "category" | "priority" | "taskId" | "metadata">>,
  ): Promise<FeedbackItem | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const updated: FeedbackItem = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.items.set(id, updated);
    return updated;
  }

  async list(filter?: FeedbackFilter): Promise<FeedbackItem[]> {
    let results = Array.from(this.items.values());
    if (filter?.projectId) results = results.filter((i) => i.projectId === filter.projectId);
    if (filter?.source) results = results.filter((i) => i.source === filter.source);
    if (filter?.status) results = results.filter((i) => i.status === filter.status);
    if (filter?.category) results = results.filter((i) => i.category === filter.category);
    const offset = filter?.offset ?? 0;
    const limit = filter?.limit ?? 100;
    return results.slice(offset, offset + limit);
  }

  async delete(id: string): Promise<boolean> {
    return this.items.delete(id);
  }
}
