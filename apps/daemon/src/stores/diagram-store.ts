import { eq } from "drizzle-orm";
import { diagrams, type Database } from "@fennec/db";
import type { DiagramStore, DiagramRecord } from "../routes/diagrams.js";

export class DrizzleDiagramStore implements DiagramStore {
  constructor(private db: Database) {}

  async listDiagrams(projectId?: string): Promise<DiagramRecord[]> {
    const rows = projectId
      ? await this.db.select().from(diagrams).where(eq(diagrams.projectId, projectId))
      : await this.db.select().from(diagrams);

    return rows.map(toRecord);
  }

  async getDiagram(id: string): Promise<DiagramRecord | null> {
    const rows = await this.db
      .select()
      .from(diagrams)
      .where(eq(diagrams.id, id));
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async createDiagram(
    data: Omit<DiagramRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<DiagramRecord> {
    const rows = await this.db
      .insert(diagrams)
      .values({
        projectId: data.projectId,
        title: data.title,
        type: data.type as "mermaid" | "flow" | "architecture",
        content: data.content,
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async updateDiagram(
    id: string,
    data: Partial<Pick<DiagramRecord, "title" | "type" | "content">>,
  ): Promise<DiagramRecord | null> {
    const values: Record<string, unknown> = { updatedAt: new Date() };
    if (data.title !== undefined) values["title"] = data.title;
    if (data.type !== undefined) values["type"] = data.type;
    if (data.content !== undefined) values["content"] = data.content;

    const rows = await this.db
      .update(diagrams)
      .set(values)
      .where(eq(diagrams.id, id))
      .returning();
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async deleteDiagram(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(diagrams)
      .where(eq(diagrams.id, id))
      .returning({ id: diagrams.id });
    return rows.length > 0;
  }
}

function toRecord(row: typeof diagrams.$inferSelect): DiagramRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    type: row.type,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
