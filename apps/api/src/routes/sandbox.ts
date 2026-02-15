import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as sandboxManager from "../services/sandbox-manager";

const router = new Hono<AuthEnv>();

router.get("/threads/:threadId/sandbox/status", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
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
