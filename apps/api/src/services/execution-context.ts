import { eq, and } from "drizzle-orm";
import { executionContext, conversationExecution } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ConflictError, ForbiddenError } from "../lib/errors";

// ─── Lock Constants ──────────────────────────────────────────────────────

const LOCK_TIMEOUT_MS = 24 * 60 * 60 * 1000; // 24 hours

const LOCK_DISALLOWED_STATUSES = ["running", "booting"];

// ─── Lock Helpers ────────────────────────────────────────────────────────

export function isLockStale(lockedAt: Date): boolean {
  return Date.now() - lockedAt.getTime() > LOCK_TIMEOUT_MS;
}

// ─── CRUD ────────────────────────────────────────────────────────────────

export async function createExecutionContext({
  db,
  workspaceId,
  projectId,
  conversationId,
  headless = false,
}: {
  db: DB;
  workspaceId: string;
  projectId?: string;
  conversationId?: string;
  headless?: boolean;
}) {
  const [row] = await db
    .insert(executionContext)
    .values({
      workspaceId,
      projectId: projectId ?? null,
      headless,
    })
    .returning();

  // Link to conversation if provided and not headless
  if (conversationId && !headless) {
    await db.insert(conversationExecution).values({
      conversationId,
      executionContextId: row.id,
      role: "primary",
    });
  }

  return row;
}

export async function getExecutionContextById({
  db,
  id,
}: {
  db: DB;
  id: string;
}) {
  const [row] = await db
    .select()
    .from(executionContext)
    .where(eq(executionContext.id, id));
  if (!row) throw new NotFoundError("ExecutionContext", id);
  return row;
}

export async function getExecutionContextsForConversation({
  db,
  conversationId,
}: {
  db: DB;
  conversationId: string;
}) {
  const rows = await db
    .select({
      executionContext: executionContext,
      junction: conversationExecution,
    })
    .from(conversationExecution)
    .innerJoin(
      executionContext,
      eq(conversationExecution.executionContextId, executionContext.id),
    )
    .where(eq(conversationExecution.conversationId, conversationId))
    .orderBy(executionContext.createdAt);

  return rows.map((r) => ({
    ...r.executionContext,
    role: r.junction.role,
  }));
}

export async function getPrimaryExecutionContext({
  db,
  conversationId,
}: {
  db: DB;
  conversationId: string;
}) {
  const [row] = await db
    .select({
      executionContext: executionContext,
      junction: conversationExecution,
    })
    .from(conversationExecution)
    .innerJoin(
      executionContext,
      eq(conversationExecution.executionContextId, executionContext.id),
    )
    .where(
      and(
        eq(conversationExecution.conversationId, conversationId),
        eq(conversationExecution.role, "primary"),
      ),
    );

  if (!row) return null;
  return row.executionContext;
}

export async function updateExecutionContextStatus({
  db,
  id,
  status,
  sandboxId,
  sandboxStatus,
  sessionId,
  daemonToken,
  bootingSubstatus,
}: {
  db: DB;
  id: string;
  status?: string;
  sandboxId?: string;
  sandboxStatus?: string;
  sessionId?: string;
  daemonToken?: string;
  bootingSubstatus?: string;
}) {
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (sandboxId !== undefined) updates.sandboxId = sandboxId;
  if (sandboxStatus !== undefined) updates.sandboxStatus = sandboxStatus;
  if (sessionId !== undefined) updates.sessionId = sessionId;
  if (daemonToken !== undefined) updates.daemonToken = daemonToken;
  if (bootingSubstatus !== undefined)
    updates.bootingSubstatus = bootingSubstatus;

  if (Object.keys(updates).length === 0) return;

  const [row] = await db
    .update(executionContext)
    .set(updates)
    .where(eq(executionContext.id, id))
    .returning();

  if (!row) throw new NotFoundError("ExecutionContext", id);
  return row;
}

// ─── Lock Management ─────────────────────────────────────────────────────

export async function acquireExecutionLock({
  db,
  id,
  userId,
}: {
  db: DB;
  id: string;
  userId: string;
}): Promise<{ lockId: string; lockedAt: string; expiresAt: string }> {
  const [row] = await db
    .select()
    .from(executionContext)
    .where(eq(executionContext.id, id));
  if (!row) throw new NotFoundError("ExecutionContext", id);

  // Check disallowed status
  if (LOCK_DISALLOWED_STATUSES.includes(row.status)) {
    throw new ConflictError(
      `Cannot lock execution context while status is ${row.status}`,
    );
  }

  // If locked by someone else and not stale, deny
  if (
    row.lockedBy &&
    row.lockedBy !== userId &&
    row.lockedAt &&
    !isLockStale(row.lockedAt)
  ) {
    throw new ConflictError(
      "Execution context is already locked by another user",
    );
  }

  // Log stale lock expiration
  if (row.lockedBy && row.lockedAt && isLockStale(row.lockedAt)) {
    console.log(
      `[execution-context] Stale lock expired for ${id} (was held by ${row.lockedBy} since ${row.lockedAt.toISOString()})`,
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOCK_TIMEOUT_MS);

  await db
    .update(executionContext)
    .set({
      lockedBy: userId,
      lockType: "local",
      lockedAt: now,
    })
    .where(eq(executionContext.id, id));

  return {
    lockId: `${id}:${userId}`,
    lockedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

export async function releaseExecutionLock({
  db,
  id,
  userId,
  isAdmin = false,
}: {
  db: DB;
  id: string;
  userId: string;
  isAdmin?: boolean;
}): Promise<void> {
  const [row] = await db
    .select()
    .from(executionContext)
    .where(eq(executionContext.id, id));
  if (!row) throw new NotFoundError("ExecutionContext", id);

  if (!isAdmin && row.lockedBy !== userId) {
    throw new ForbiddenError(
      "You do not hold the lock on this execution context",
    );
  }

  await db
    .update(executionContext)
    .set({
      lockedBy: null,
      lockType: null,
      lockedAt: null,
    })
    .where(eq(executionContext.id, id));
}

export function isExecutionContextLocked(row: {
  lockedBy: string | null;
  lockedAt: Date | null;
}): boolean {
  if (!row.lockedBy || !row.lockedAt) return false;
  return !isLockStale(row.lockedAt);
}

// ─── Lifecycle ───────────────────────────────────────────────────────────

export async function archiveExecutionContext({
  db,
  id,
}: {
  db: DB;
  id: string;
}) {
  const [row] = await db
    .update(executionContext)
    .set({ status: "archived" })
    .where(eq(executionContext.id, id))
    .returning();
  if (!row) throw new NotFoundError("ExecutionContext", id);
  return row;
}

export async function deleteExecutionContext({
  db,
  id,
}: {
  db: DB;
  id: string;
}) {
  // Cascade: conversation_execution rows are deleted by FK onDelete cascade
  const [row] = await db
    .delete(executionContext)
    .where(eq(executionContext.id, id))
    .returning();
  if (!row) throw new NotFoundError("ExecutionContext", id);
  return row;
}
