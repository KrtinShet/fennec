import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as repositoryService from "../services/repository";

const router = new Hono<AuthEnv>();

router.get("/projects/:projectId/repositories", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const data = await repositoryService.getRepositoriesByProject({
      db,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/workspaces/:workspaceId/repositories", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await repositoryService.getRepositoriesByWorkspace({
      db,
      workspaceId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.post("/projects/:projectId/repositories", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const body = await c.req.json();
    const data = await repositoryService.createRepository({
      db,
      projectId,
      ...body,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.get("/repositories/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await repositoryService.getRepositoryById({
      db,
      repositoryId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.put("/repositories/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const body = await c.req.json();
    const data = await repositoryService.updateRepository({
      db,
      repositoryId: id,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

router.delete("/repositories/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await repositoryService.deleteRepository({
      db,
      repositoryId: id,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
