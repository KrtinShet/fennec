import { EventEmitter } from "node:events";

export type AttentionState = "idle" | "working" | "needs_input" | "completed" | "failed" | "stuck";

export interface AttentionEntry {
  sessionId: string;
  taskId: string;
  projectId: string;
  state: AttentionState;
  title: string;
  reason?: string;
  updatedAt: Date;
  metadata?: Record<string, unknown>;
}

export interface AttentionStore {
  upsert(entry: AttentionEntry): Promise<void>;
  getAll(): Promise<AttentionEntry[]>;
  getBySession(sessionId: string): Promise<AttentionEntry | null>;
  delete(sessionId: string): Promise<void>;
}

const STATE_PRIORITY: Record<AttentionState, number> = {
  needs_input: 0,
  failed: 1,
  stuck: 2,
  working: 3,
  completed: 4,
  idle: 5,
};

export class AttentionService extends EventEmitter {
  private entries = new Map<string, AttentionEntry>();

  constructor(private store?: AttentionStore) {
    super();
  }

  async updateState(sessionId: string, update: Partial<AttentionEntry>): Promise<void> {
    const existing = this.entries.get(sessionId) ?? {
      sessionId,
      taskId: "",
      projectId: "",
      state: "idle" as AttentionState,
      title: "",
      updatedAt: new Date(),
    };

    const entry: AttentionEntry = { ...existing, ...update, updatedAt: new Date() };
    this.entries.set(sessionId, entry);

    if (this.store) {
      await this.store.upsert(entry);
    }

    this.emit("attention:changed", entry);

    if (entry.state === "needs_input") {
      this.emit("attention:needs_input", entry);
    }
  }

  getAll(): AttentionEntry[] {
    return Array.from(this.entries.values()).sort((a, b) => {
      const pa = STATE_PRIORITY[a.state] ?? 5;
      const pb = STATE_PRIORITY[b.state] ?? 5;
      return pa - pb;
    });
  }

  getBySession(sessionId: string): AttentionEntry | undefined {
    return this.entries.get(sessionId);
  }

  getByState(state: AttentionState): AttentionEntry[] {
    return this.getAll().filter((e) => e.state === state);
  }

  getNeedsAttention(): AttentionEntry[] {
    return this.getAll().filter(
      (e) => e.state === "needs_input" || e.state === "failed" || e.state === "stuck",
    );
  }

  dismiss(sessionId: string): void {
    const entry = this.entries.get(sessionId);
    if (entry && entry.state === "needs_input") {
      void this.updateState(sessionId, { state: "working" });
    }
  }

  cleanup(sessionId: string): void {
    this.entries.delete(sessionId);
  }
}
