import { eq, and, sql } from "drizzle-orm";
import { conversation, conversationMessage } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError } from "../lib/errors";

// ─── Queries ────────────────────────────────────────────────────────────

export async function getConversationsByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  return db
    .select()
    .from(conversation)
    .where(eq(conversation.projectId, projectId));
}

export async function getConversationById({
  db,
  conversationId,
  projectId,
}: {
  db: DB;
  conversationId: string;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(conversation)
    .where(
      and(
        eq(conversation.id, conversationId),
        eq(conversation.projectId, projectId),
      ),
    );
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

export async function getConversationByIdOnly({
  db,
  conversationId,
}: {
  db: DB;
  conversationId: string;
}) {
  const [row] = await db
    .select()
    .from(conversation)
    .where(eq(conversation.id, conversationId));
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

export async function updateConversationByIdOnly({
  db,
  conversationId,
  updates,
}: {
  db: DB;
  conversationId: string;
  updates: Partial<{
    title: string;
    status: "active" | "awaiting_input" | "complete" | "archived";
    type: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
    agentType: "claude" | "gemini" | "codex" | "amp" | "opencode";
    agentModel: string;
  }>;
}) {
  const [row] = await db
    .update(conversation)
    .set(updates)
    .where(eq(conversation.id, conversationId))
    .returning();
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

export async function createConversation({
  db,
  projectId,
  workspaceId,
  title,
  type,
  agentType,
  agentModel,
  initialMessage,
}: {
  db: DB;
  projectId: string;
  workspaceId: string;
  title?: string;
  type?: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
  agentType?: "claude" | "gemini" | "codex" | "amp" | "opencode";
  agentModel?: string;
  initialMessage?: string;
}) {
  const [row] = await db
    .insert(conversation)
    .values({
      projectId,
      workspaceId,
      title,
      type,
      agentType: agentType ?? "claude",
      agentModel: agentModel ?? undefined,
      messageCount: initialMessage ? 1 : 0,
      lastMessagePreview: initialMessage
        ? initialMessage.slice(0, 200)
        : undefined,
    })
    .returning();

  if (initialMessage) {
    await db.insert(conversationMessage).values({
      conversationId: row.id,
      role: "user",
      content: initialMessage,
    });
  }

  return row;
}

export async function updateConversation({
  db,
  conversationId,
  projectId,
  updates,
}: {
  db: DB;
  conversationId: string;
  projectId: string;
  updates: Partial<{
    title: string;
    type: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
    agentType: "claude" | "gemini" | "codex" | "amp" | "opencode";
    agentModel: string;
  }>;
}) {
  const [row] = await db
    .update(conversation)
    .set(updates)
    .where(
      and(
        eq(conversation.id, conversationId),
        eq(conversation.projectId, projectId),
      ),
    )
    .returning();
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

export async function deleteConversation({
  db,
  conversationId,
  projectId,
}: {
  db: DB;
  conversationId: string;
  projectId: string;
}) {
  const [row] = await db
    .delete(conversation)
    .where(
      and(
        eq(conversation.id, conversationId),
        eq(conversation.projectId, projectId),
      ),
    )
    .returning();
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

export async function archiveConversation({
  db,
  conversationId,
  projectId,
}: {
  db: DB;
  conversationId: string;
  projectId: string;
}) {
  const [row] = await db
    .update(conversation)
    .set({ status: "archived" })
    .where(
      and(
        eq(conversation.id, conversationId),
        eq(conversation.projectId, projectId),
      ),
    )
    .returning();
  if (!row) throw new NotFoundError("Conversation", conversationId);
  return row;
}

// ─── Messages ───────────────────────────────────────────────────────────

export async function getMessagesByConversation({
  db,
  conversationId,
}: {
  db: DB;
  conversationId: string;
}) {
  return db
    .select()
    .from(conversationMessage)
    .where(eq(conversationMessage.conversationId, conversationId))
    .orderBy(conversationMessage.createdAt);
}

export async function createConversationMessage({
  db,
  conversationId,
  role,
  content,
  metadata,
}: {
  db: DB;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  metadata?: Record<string, unknown>;
}) {
  const [message] = await db
    .insert(conversationMessage)
    .values({ conversationId, role, content, metadata })
    .returning();

  await db
    .update(conversation)
    .set({
      messageCount: sql`${conversation.messageCount} + 1`,
      lastMessagePreview: content.slice(0, 200),
    })
    .where(eq(conversation.id, conversationId));

  // Turn creation is handled by the dispatch endpoint (POST /threads/:id/dispatch)
  // to avoid dual-dispatch race conditions.
  return { ...message, turnId: null };
}
