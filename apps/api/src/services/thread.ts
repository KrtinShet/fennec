import { eq, sql } from "drizzle-orm";
import { thread, threadMessage, threadTurn } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError } from "../lib/errors";

export async function getThreadsByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return db.select().from(thread).where(eq(thread.projectId, projectId));
}

export async function getThreadById({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}) {
  const [row] = await db.select().from(thread).where(eq(thread.id, threadId));
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function createThread({
  db,
  projectId,
  workspaceId,
  title,
  type,
  initialMessage,
}: {
  db: DB;
  projectId: string;
  workspaceId: string;
  title?: string;
  type?: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
  initialMessage?: string;
}) {
  const [row] = await db
    .insert(thread)
    .values({
      projectId,
      workspaceId,
      title,
      type,
      messageCount: initialMessage ? 1 : 0,
      lastMessagePreview: initialMessage
        ? initialMessage.slice(0, 200)
        : undefined,
    })
    .returning();

  if (initialMessage) {
    await db.insert(threadMessage).values({
      threadId: row.id,
      role: "user",
      content: initialMessage,
    });
  }

  return row;
}

export async function updateThread({
  db,
  threadId,
  updates,
}: {
  db: DB;
  threadId: string;
  updates: Partial<{
    title: string;
    type: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
  }>;
}) {
  const [row] = await db
    .update(thread)
    .set(updates)
    .where(eq(thread.id, threadId))
    .returning();
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function deleteThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}) {
  const [row] = await db
    .delete(thread)
    .where(eq(thread.id, threadId))
    .returning();
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function archiveThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}) {
  const [row] = await db
    .update(thread)
    .set({ status: "archived" })
    .where(eq(thread.id, threadId))
    .returning();
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function getMessagesByThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}) {
  return db
    .select()
    .from(threadMessage)
    .where(eq(threadMessage.threadId, threadId))
    .orderBy(threadMessage.createdAt);
}

export async function createMessage({
  db,
  threadId,
  role,
  content,
  metadata,
}: {
  db: DB;
  threadId: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata?: Record<string, unknown>;
}) {
  const [message] = await db
    .insert(threadMessage)
    .values({ threadId, role, content, metadata })
    .returning();

  await db
    .update(thread)
    .set({
      messageCount: sql`${thread.messageCount} + 1`,
      lastMessagePreview: content.slice(0, 200),
    })
    .where(eq(thread.id, threadId));

  // Auto-create a pending turn for user messages
  let turn = null;
  if (role === "user") {
    [turn] = await db
      .insert(threadTurn)
      .values({
        threadId,
        promptMessageId: message.id,
        permissionMode: "plan",
        model: "sonnet",
      })
      .returning();
  }

  return { ...message, turnId: turn?.id ?? null };
}
