import { eq, and, asc, isNull, ilike, or } from "drizzle-orm";
import { knowledgeDocument } from "@fennec/db";
import type { DB } from "../lib/db";

export async function getDocuments({
  db,
  workspaceId,
  projectId,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
}): Promise<(typeof knowledgeDocument.$inferSelect)[]> {
  if (projectId) {
    return db
      .select()
      .from(knowledgeDocument)
      .where(
        and(
          eq(knowledgeDocument.workspaceId, workspaceId),
          eq(knowledgeDocument.projectId, projectId),
        ),
      )
      .orderBy(asc(knowledgeDocument.createdAt));
  }
  return db
    .select()
    .from(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.workspaceId, workspaceId),
        isNull(knowledgeDocument.projectId),
      ),
    )
    .orderBy(asc(knowledgeDocument.createdAt));
}

export async function getDocument({
  db,
  documentId,
}: {
  db: DB;
  documentId: string;
}): Promise<typeof knowledgeDocument.$inferSelect | undefined> {
  const [row] = await db
    .select()
    .from(knowledgeDocument)
    .where(eq(knowledgeDocument.id, documentId))
    .limit(1);
  return row;
}

export async function createDocument({
  db,
  workspaceId,
  projectId,
  title,
  content,
  contentType,
  metadata,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string | null;
  title: string;
  content: string;
  contentType?: "markdown" | "text";
  metadata?: Record<string, unknown>;
}): Promise<typeof knowledgeDocument.$inferSelect> {
  const tokenCount = Math.ceil(content.length / 4);
  const [row] = await db
    .insert(knowledgeDocument)
    .values({
      workspaceId,
      projectId: projectId ?? null,
      title,
      content,
      contentType: contentType ?? "markdown",
      metadata: metadata ?? {},
      tokenCount,
    })
    .returning();
  return row!;
}

export async function updateDocument({
  db,
  documentId,
  workspaceId,
  updates,
}: {
  db: DB;
  documentId: string;
  workspaceId: string;
  updates: Partial<{
    title: string;
    content: string;
    contentType: "markdown" | "text";
    metadata: Record<string, unknown>;
  }>;
}): Promise<typeof knowledgeDocument.$inferSelect> {
  const setValues: Record<string, unknown> = { ...updates };
  if (updates.content) {
    setValues.tokenCount = Math.ceil(updates.content.length / 4);
  }
  // Ownership check: only update if document belongs to the workspace
  const [row] = await db
    .update(knowledgeDocument)
    .set(setValues)
    .where(
      and(
        eq(knowledgeDocument.id, documentId),
        eq(knowledgeDocument.workspaceId, workspaceId),
      ),
    )
    .returning();
  return row!;
}

export async function deleteDocument({
  db,
  documentId,
  workspaceId,
}: {
  db: DB;
  documentId: string;
  workspaceId: string;
}): Promise<void> {
  // Ownership check: only delete if document belongs to the workspace
  await db
    .delete(knowledgeDocument)
    .where(
      and(
        eq(knowledgeDocument.id, documentId),
        eq(knowledgeDocument.workspaceId, workspaceId),
      ),
    );
}

export async function searchDocuments({
  db,
  workspaceId,
  query,
  projectId,
}: {
  db: DB;
  workspaceId: string;
  query: string;
  projectId?: string | null;
}): Promise<(typeof knowledgeDocument.$inferSelect)[]> {
  const pattern = `%${query}%`;
  const conditions = [
    eq(knowledgeDocument.workspaceId, workspaceId),
    or(
      ilike(knowledgeDocument.title, pattern),
      ilike(knowledgeDocument.content, pattern),
    ),
  ];
  if (projectId) {
    conditions.push(eq(knowledgeDocument.projectId, projectId));
  }
  return db
    .select()
    .from(knowledgeDocument)
    .where(and(...conditions))
    .orderBy(asc(knowledgeDocument.createdAt));
}
