import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as skillsService from "../services/skills";

const router = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/skills — list skills
router.get("/workspaces/:workspaceId/skills", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const projectId = c.req.query("projectId") || null;
    const data = await skillsService.getSkills({ db, workspaceId, projectId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/skills — create skill
router.post("/workspaces/:workspaceId/skills", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const data = await skillsService.createSkill({
      db,
      workspaceId,
      projectId: body.projectId ?? null,
      name: body.name,
      slug: body.slug,
      type: body.type,
      content: body.content,
      sortOrder: body.sortOrder,
    });
    return c.json({ data }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/skills/reorder — reorder skills (before :skillId route)
router.put("/workspaces/:workspaceId/skills/reorder", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    await skillsService.reorderSkills({
      db,
      skillIds: body.skillIds,
    });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/skills/:skillId — update skill
router.put("/workspaces/:workspaceId/skills/:skillId", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, skillId } = c.req.param();
    const body = await c.req.json();
    const data = await skillsService.updateSkill({
      db,
      skillId,
      workspaceId,
      updates: body,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /workspaces/:workspaceId/skills/:skillId — delete skill
router.delete("/workspaces/:workspaceId/skills/:skillId", async (c) => {
  try {
    const db = getDb();
    const { workspaceId, skillId } = c.req.param();
    await skillsService.deleteSkill({ db, skillId, workspaceId });
    return c.json({ data: { success: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as skillRoutes };
