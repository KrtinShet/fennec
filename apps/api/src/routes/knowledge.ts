import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as knowledgeService from "../services/knowledge";

const router = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/knowledge — list documents
router.get("/workspaces/:workspaceId/knowledge", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const projectId = c.req.query("projectId") || null;
    const data = await knowledgeService.getDocuments({
      db,
      workspaceId,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/knowledge/search — search documents
router.get("/workspaces/:workspaceId/knowledge/search", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const q = c.req.query("q") || "";
    const projectId = c.req.query("projectId") || null;
    const data = await knowledgeService.searchDocuments({
      db,
      workspaceId,
      query: q,
      projectId,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/knowledge/:id — get single document
router.get("/workspaces/:workspaceId/knowledge/:id", async (c) => {
  try {
    const db = getDb();
    const { id } = c.req.param();
    const data = await knowledgeService.getDocument({ db, documentId: id });
    if (!data) {
      return c.json({ error: "Document not found" }, 404);
    }
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/knowledge — create document
router.post("/workspaces/:workspaceId/knowledge", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await knowledgeService.createDocument({
      db,
      workspaceId,
      projectId: body.projectId ?? null,
      title: body.title,
      content: body.content,
      contentType: body.contentType,
      metadata: body.metadata,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/knowledge/:id — update document
router.put("/workspaces/:workspaceId/knowledge/:id", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, id } = c.req.param();
    const body = await c.req.json();
    const data = await knowledgeService.updateDocument({
      db,
      documentId: id,
      workspaceId,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /workspaces/:workspaceId/knowledge/:id — delete document
router.delete("/workspaces/:workspaceId/knowledge/:id", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, id } = c.req.param();
    await knowledgeService.deleteDocument({ db, documentId: id, workspaceId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as knowledgeRoutes };
