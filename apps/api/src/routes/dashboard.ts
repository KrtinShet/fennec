import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import { getDashboard } from "../services/dashboard";

const dashboardRoutes = new Hono<AuthEnv>();

dashboardRoutes.get("/projects/:projectId/dashboard", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const data = await getDashboard({ db, projectId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { dashboardRoutes };
