import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { getCostsByProject } from "../services/cost";

const costRoutes = new Hono<AuthEnv>();

// GET /projects/:projectId/costs
costRoutes.get("/projects/:projectId/costs", async (c) => {
  try {
    const { projectId } = c.req.param();
    const db = getDb();
    const data = await getCostsByProject({ db, projectId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { costRoutes };
