import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { getTemplates } from "@fennec/templates";
import { applyTemplate } from "../services/template-applier";

const router = new Hono<AuthEnv>();

// GET /templates — list available workspace templates
router.get("/templates", async (c) => {
  try {
    const templates = getTemplates();
    return c.json({ data: templates });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:workspaceId/apply-template — apply template to workspace
router.post("/workspaces/:workspaceId/apply-template", async (c) => {
  try {
    const db = getDb();
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const { templateId } = body as { templateId: string };

    if (!templateId) {
      return c.json({ error: "templateId is required" }, 400);
    }

    const result = await applyTemplate({ db, workspaceId, templateId });
    return c.json({ data: result });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { router as templateRoutes };
