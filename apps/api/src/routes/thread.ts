import { Hono } from "hono";
import { asc, eq } from "drizzle-orm";
import { threadTurn } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as threadService from "../services/thread";

const router = new Hono<AuthEnv>();

router.get("/projects/:projectId/threads", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const data = await threadService.getThreadsByProject({ db, projectId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:projectId/threads", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.createThread({
      db,
      projectId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await threadService.getThreadById({ db, threadId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.updateThread({
      db,
      threadId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/threads/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await threadService.deleteThread({ db, threadId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:id/archive", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await threadService.archiveThread({ db, threadId: id });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:threadId/messages", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await threadService.getMessagesByThread({ db, threadId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/threads/:threadId/messages", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const body = await c.req.json();
    const data = await threadService.createMessage({
      db,
      threadId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/threads/:threadId/turns", async (c) => {
  try {
    const db = getDb();
    const { threadId } = c.req.param();
    const data = await db
      .select()
      .from(threadTurn)
      .where(eq(threadTurn.threadId, threadId))
      .orderBy(asc(threadTurn.createdAt));
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
