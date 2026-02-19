import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as ecService from "../services/execution-context";

const router = new Hono<AuthEnv>();

// ─── Single Execution Context ────────────────────────────────────────────

router.get("/execution-contexts/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await ecService.getExecutionContextById({ db, id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.patch("/execution-contexts/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await ecService.updateExecutionContextStatus({
      db,
      id,
      ...body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/execution-contexts/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const { hard } = c.req.query();

    let data;
    if (hard === "true") {
      data = await ecService.deleteExecutionContext({ db, id });
    } else {
      data = await ecService.archiveExecutionContext({ db, id });
    }
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Lock Routes ─────────────────────────────────────────────────────────

router.post("/execution-contexts/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    const data = await ecService.acquireExecutionLock({ db, id, userId });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/execution-contexts/:id/lock", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const userId = c.get("userId");
    await ecService.releaseExecutionLock({ db, id, userId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Conversation-scoped Routes ──────────────────────────────────────────

router.get("/conversations/:conversationId/execution-contexts", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const data = await ecService.getExecutionContextsForConversation({
      db,
      conversationId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/conversations/:conversationId/execution-contexts", async (c) => {
  try {
    const db = getDb();
    const { conversationId } = c.req.param();
    const body = await c.req.json();

    const data = await ecService.createExecutionContext({
      db,
      workspaceId: body.workspaceId,
      projectId: body.projectId,
      conversationId,
      headless: body.headless,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
