// TODO: Replace with DrizzleAttentionStore when schema is added
import type { AttentionStore, AttentionEntry } from "../services/attention-service.js";

export class InMemoryAttentionStore implements AttentionStore {
  private entries = new Map<string, AttentionEntry>();

  async upsert(entry: AttentionEntry): Promise<void> {
    this.entries.set(entry.sessionId, entry);
  }

  async getAll(): Promise<AttentionEntry[]> {
    return Array.from(this.entries.values());
  }

  async getBySession(sessionId: string): Promise<AttentionEntry | null> {
    return this.entries.get(sessionId) ?? null;
  }

  async delete(sessionId: string): Promise<void> {
    this.entries.delete(sessionId);
  }
}

export type { AttentionStore, AttentionEntry };
