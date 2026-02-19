import { eq, and, isNull, sql } from "drizzle-orm";
import { thread, threadMessage } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ConflictError, ForbiddenError } from "../lib/errors";

// ─── Lock Constants ──────────────────────────────────────────────────────

const LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours

const LOCK_DISALLOWED_STATUSES = ["working", "booting"];

// ─── Lock Helpers ────────────────────────────────────────────────────────

export function isLockStale(lockedAt: Date): boolean {
  return Date.now() - lockedAt.getTime() > LOCK_TIMEOUT_MS;
}

export function validateLockEligibility(
  threadRow: {
    status: string | null;
    lockedBy: string | null;
    lockedAt: Date | null;
  },
  userId: string,
): { eligible: boolean; reason?: string } {
  // Check disallowed status
  if (threadRow.status && LOCK_DISALLOWED_STATUSES.includes(threadRow.status)) {
    return {
      eligible: false,
      reason: `Cannot lock thread while agent is ${threadRow.status}`,
    };
  }

  // If locked by someone else and not stale, deny
  if (
    threadRow.lockedBy &&
    threadRow.lockedBy !== userId &&
    threadRow.lockedAt &&
    !isLockStale(threadRow.lockedAt)
  ) {
    return {
      eligible: false,
      reason: "Thread is already locked by another user",
    };
  }

  return { eligible: true };
}

export async function acquireLock({
  db,
  threadId,
  userId,
}: {
  db: DB;
  threadId: string;
  userId: string;
}): Promise<{ lockId: string; lockedAt: string; expiresAt: string }> {
  const [row] = await db.select().from(thread).where(eq(thread.id, threadId));
  if (!row) throw new NotFoundError("Thread", threadId);

  const check = validateLockEligibility(row, userId);
  if (!check.eligible) {
    throw new ConflictError(check.reason!);
  }

  // Log stale lock expiration if we're replacing an expired lock
  if (row.lockedBy && row.lockedAt && isLockStale(row.lockedAt)) {
    console.log(
      `[lock] Stale lock expired for thread ${threadId} (was held by ${row.lockedBy} since ${row.lockedAt.toISOString()})`,
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOCK_TIMEOUT_MS);

  await db
    .update(thread)
    .set({
      lockedBy: userId,
      lockType: "local",
      lockedAt: now,
    })
    .where(eq(thread.id, threadId));

  return {
    lockId: `${threadId}:${userId}`,
    lockedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export async function releaseLock({
  db,
  threadId,
  userId,
  isAdmin = false,
}: {
  db: DB;
  threadId: string;
  userId: string;
  isAdmin?: boolean;
}): Promise<void> {
  const [row] = await db.select().from(thread).where(eq(thread.id, threadId));
  if (!row) throw new NotFoundError("Thread", threadId);

  if (!isAdmin && row.lockedBy !== userId) {
    throw new ForbiddenError("You do not hold the lock on this thread");
  }

  await db
    .update(thread)
    .set({
      lockedBy: null,
      lockType: null,
      lockedAt: null,
    })
    .where(eq(thread.id, threadId));
}

export function isThreadLocked(threadRow: {
  lockedBy: string | null;
  lockedAt: Date | null;
}): boolean {
  if (!threadRow.lockedBy || !threadRow.lockedAt) return false;
  return !isLockStale(threadRow.lockedAt);
}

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
  projectId,
}: {
  db: DB;
  threadId: string;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(thread)
    .where(and(eq(thread.id, threadId), eq(thread.projectId, projectId)));
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function getThreadByIdOnly({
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

export async function updateThreadByIdOnly({
  db,
  threadId,
  updates,
}: {
  db: DB;
  threadId: string;
  updates: Partial<{
    title: string;
    status:
      | "active"
      | "working"
      | "awaiting_input"
      | "complete"
      | "archived"
      | "locked";
    type: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
    agentType: "claude" | "gemini" | "codex" | "amp" | "opencode";
    agentModel: string;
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

export async function createThread({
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
    .insert(thread)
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
  projectId,
  updates,
}: {
  db: DB;
  threadId: string;
  projectId: string;
  updates: Partial<{
    title: string;
    type: "meeting_notes" | "brainstorm" | "planning" | "debug" | "freeform";
    agentType: "claude" | "gemini" | "codex" | "amp" | "opencode";
    agentModel: string;
  }>;
}) {
  const [row] = await db
    .update(thread)
    .set(updates)
    .where(and(eq(thread.id, threadId), eq(thread.projectId, projectId)))
    .returning();
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function deleteThread({
  db,
  threadId,
  projectId,
}: {
  db: DB;
  threadId: string;
  projectId: string;
}) {
  const [row] = await db
    .delete(thread)
    .where(and(eq(thread.id, threadId), eq(thread.projectId, projectId)))
    .returning();
  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

export async function archiveThread({
  db,
  threadId,
  projectId,
}: {
  db: DB;
  threadId: string;
  projectId: string;
}) {
  const [row] = await db
    .update(thread)
    .set({ status: "archived" })
    .where(and(eq(thread.id, threadId), eq(thread.projectId, projectId)))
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

  // Turn creation is handled by the dispatch endpoint (POST /threads/:id/dispatch)
  // to avoid dual-dispatch race conditions.
  return { ...message, turnId: null };
}

// ─── Conversation Aliases (Backward Compat) ──────────────────────────────
// Import and re-export conversation service functions under the thread module
// so callers can gradually migrate to the conversation service.

/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { getConversationsByProject } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { getConversationById } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { getConversationByIdOnly } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { updateConversationByIdOnly } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { createConversation } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { updateConversation } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { deleteConversation } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { archiveConversation } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { createConversationMessage } from "./conversation";
/** @deprecated Use `import * as ConversationService from "./conversation"` instead */
export { getMessagesByConversation } from "./conversation";
