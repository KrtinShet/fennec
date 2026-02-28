import { eq, and, isNull, desc } from "drizzle-orm";
import { documents, documentVersions, type Database } from "@fennec/db";
import type { DocumentStoreRoutes, DocumentRecord, DocumentVersionRecord } from "../routes/documents.js";

export class DrizzleDocumentStore implements DocumentStoreRoutes {
  constructor(private db: Database) {}

  async listDocuments(filter?: { projectId?: string; type?: string; parentId?: string | null }): Promise<DocumentRecord[]> {
    const conditions = [];
    if (filter?.projectId) conditions.push(eq(documents.projectId, filter.projectId));
    if (filter?.type) conditions.push(eq(documents.type, filter.type));
    if (filter?.parentId === null) conditions.push(isNull(documents.parentId));
    else if (filter?.parentId) conditions.push(eq(documents.parentId, filter.parentId));

    const rows = conditions.length > 0
      ? await this.db.select().from(documents).where(and(...conditions)).orderBy(documents.title)
      : await this.db.select().from(documents).orderBy(documents.title);

    return rows.map(toRecord);
  }

  async getDocument(id: string): Promise<DocumentRecord | null> {
    const rows = await this.db.select().from(documents).where(eq(documents.id, id));
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async createDocument(data: { projectId: string; title: string; type: string; content?: string; parentId?: string }): Promise<DocumentRecord> {
    const rows = await this.db
      .insert(documents)
      .values({
        projectId: data.projectId,
        title: data.title,
        type: data.type,
        content: data.content ?? "",
        parentId: data.parentId ?? null,
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async updateDocument(id: string, data: { title?: string; content?: string; parentId?: string | null }): Promise<DocumentRecord | null> {
    // If content changed, save current version to history first
    if (data.content !== undefined) {
      const existing = await this.getDocument(id);
      if (!existing) return null;

      // Save current content as a version
      await this.db.insert(documentVersions).values({
        documentId: id,
        version: existing.version,
        content: existing.content,
      });

      // Update with new content + increment version
      const values: Record<string, unknown> = {
        content: data.content,
        version: existing.version + 1,
        updatedAt: new Date(),
      };
      if (data.title !== undefined) values["title"] = data.title;
      if (data.parentId !== undefined) values["parentId"] = data.parentId;

      const rows = await this.db
        .update(documents)
        .set(values)
        .where(eq(documents.id, id))
        .returning();
      return rows[0] ? toRecord(rows[0]) : null;
    }

    // No content change — just update metadata
    const values: Record<string, unknown> = { updatedAt: new Date() };
    if (data.title !== undefined) values["title"] = data.title;
    if (data.parentId !== undefined) values["parentId"] = data.parentId;

    const rows = await this.db
      .update(documents)
      .set(values)
      .where(eq(documents.id, id))
      .returning();
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async deleteDocument(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(documents)
      .where(eq(documents.id, id))
      .returning({ id: documents.id });
    return rows.length > 0;
  }

  async getVersions(documentId: string): Promise<DocumentVersionRecord[]> {
    const rows = await this.db
      .select()
      .from(documentVersions)
      .where(eq(documentVersions.documentId, documentId))
      .orderBy(desc(documentVersions.version));
    return rows.map(toVersionRecord);
  }

  async getVersion(documentId: string, version: number): Promise<DocumentVersionRecord | null> {
    const rows = await this.db
      .select()
      .from(documentVersions)
      .where(and(eq(documentVersions.documentId, documentId), eq(documentVersions.version, version)));
    return rows[0] ? toVersionRecord(rows[0]) : null;
  }
}

function toRecord(row: typeof documents.$inferSelect): DocumentRecord {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    type: row.type,
    content: row.content,
    version: row.version,
    parentId: row.parentId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toVersionRecord(row: typeof documentVersions.$inferSelect): DocumentVersionRecord {
  return {
    id: row.id,
    documentId: row.documentId,
    version: row.version,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}
