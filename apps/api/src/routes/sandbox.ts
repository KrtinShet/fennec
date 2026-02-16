import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { thread, workspaceMember } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { AppError, NotFoundError } from "../lib/errors";
import * as sandboxManager from "../services/sandbox-manager";

const router = new Hono<AuthEnv>();

/**
 * Verify the authenticated user has access to the thread's workspace.
 * Returns the thread row if authorized, throws 403 otherwise.
 */
async function authorizeThreadAccess(
  db: ReturnType<typeof getDb>,
  threadId: string,
  userId: string,
) {
  const [row] = await db
    .select({ workspaceId: thread.workspaceId })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!row) throw new NotFoundError("Thread", threadId);

  const [membership] = await db
    .select({ id: workspaceMember.id })
    .from(workspaceMember)
    .where(
      and(
        eq(workspaceMember.workspaceId, row.workspaceId),
        eq(workspaceMember.userId, userId),
      ),
    );

  if (!membership) {
    throw new AppError(403, "Not authorized to access this thread's sandbox");
  }
}

router.get("/threads/:threadId/sandbox/status", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const userId = c.get("userId");
    await authorizeThreadAccess(db, threadId, userId);
    const data = await sandboxManager.getThreadSandboxStatus({
      db,
      threadId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:threadId/sandbox/extend", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const userId = c.get("userId");
    await authorizeThreadAccess(db, threadId, userId);
    await sandboxManager.extendThreadSandboxLife({ db, threadId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:threadId/sandbox/hibernate", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const userId = c.get("userId");
    await authorizeThreadAccess(db, threadId, userId);
    await sandboxManager.hibernateThreadSandbox({ db, threadId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Env endpoint (E10-S03) ──────────────────────────────────

router.get("/threads/:threadId/sandbox/env", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const userId = c.get("userId");
    await authorizeThreadAccess(db, threadId, userId);
    const env = await sandboxManager.getThreadSandboxEnv({ db, threadId });
    return c.json({ data: { env } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Keepalive endpoint (E10-S03) ────────────────────────────

router.post("/threads/:threadId/sandbox/keepalive", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const userId = c.get("userId");
    await authorizeThreadAccess(db, threadId, userId);
    await sandboxManager.extendThreadSandboxLife({ db, threadId });
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    return c.json({
      data: { status: "extended", expiresAt },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
