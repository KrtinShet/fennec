import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as personasService from "../services/personas";

const router = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/personas — list personas
router.get("/workspaces/:workspaceId/personas", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const data = await personasService.getPersonas({ db, workspaceId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/personas/:personaId — get persona
router.get("/workspaces/:workspaceId/personas/:personaId", async (c) => {
  try {
    const db = getDb();
    const { personaId } = c.req.param();
    const data = await personasService.getPersona({ db, personaId });
    if (!data) return c.json({ error: "Persona not found" }, 404);
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/personas — create persona
router.post("/workspaces/:workspaceId/personas", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await personasService.createPersona({
      db,
      workspaceId,
      name: body.name,
      avatar: body.avatar,
      role: body.role,
      instructions: body.instructions,
      isDefault: body.isDefault,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/personas/:personaId — update persona
router.put("/workspaces/:workspaceId/personas/:personaId", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, personaId } = c.req.param();
    const body = await c.req.json();
    const data = await personasService.updatePersona({
      db,
      personaId,
      workspaceId,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /workspaces/:workspaceId/personas/:personaId — delete persona
router.delete("/workspaces/:workspaceId/personas/:personaId", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, personaId } = c.req.param();
    await personasService.deletePersona({ db, personaId, workspaceId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as personaRoutes };
