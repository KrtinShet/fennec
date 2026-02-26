import { eq, ilike, and, sql } from "drizzle-orm";
import { knowledgeEntries, type Database } from "@fennec/db";
import type { KnowledgeSearchStore, KnowledgeSearchResult } from "../routes/knowledge.js";

export class DrizzleKnowledgeSearchStore implements KnowledgeSearchStore {
  constructor(private db: Database) {}

  async search(query: string, projectId?: string, limit?: number): Promise<KnowledgeSearchResult[]> {
    const maxResults = limit ?? 10;
    const pattern = `%${query}%`;

    const conditions = [ilike(knowledgeEntries.content, pattern)];
    if (projectId) {
      conditions.push(eq(knowledgeEntries.projectId, projectId));
    }

    const rows = await this.db
      .select()
      .from(knowledgeEntries)
      .where(and(...conditions))
      .orderBy(sql`${knowledgeEntries.createdAt} DESC`)
      .limit(maxResults);

    return rows.map((row) => ({
      id: row.id,
      projectId: row.projectId,
      type: row.type,
      content: row.content,
      metadata: row.metadata ?? {},
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
