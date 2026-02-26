import { eq } from "drizzle-orm";
import { decisions, type Database } from "@fennec/db";
import type { DecisionStore, DecisionRecord } from "../routes/decisions.js";

export class DrizzleDecisionStore implements DecisionStore {
  constructor(private db: Database) {}

  async listDecisions(projectId?: string): Promise<DecisionRecord[]> {
    const rows = projectId
      ? await this.db.select().from(decisions).where(eq(decisions.projectId, projectId))
      : await this.db.select().from(decisions);

    return rows.map(toRecord);
  }

  async getDecision(id: string): Promise<DecisionRecord | null> {
    const rows = await this.db
      .select()
      .from(decisions)
      .where(eq(decisions.id, id));
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async createDecision(
    data: Pick<DecisionRecord, "projectId" | "title"> &
      Partial<Pick<DecisionRecord, "rationale" | "context">>,
  ): Promise<DecisionRecord> {
    const rows = await this.db
      .insert(decisions)
      .values({
        projectId: data.projectId,
        title: data.title,
        rationale: data.rationale ?? null,
        context: data.context ?? null,
      })
      .returning();
    return toRecord(rows[0]!);
  }
}

function toRecord(row: typeof decisions.$inferSelect): DecisionRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    rationale: row.rationale,
    context: row.context,
    createdAt: row.createdAt.toISOString(),
  };
}
