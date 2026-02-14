import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as activityService from "../services/activity";

const router = new Hono<AuthEnv>();

router.get("/projects/:projectId/activity", async (c) => {
  try {
    const db = getDb();
    const { projectId } = c.req.param();
    const limit = parseInt(c.req.query("limit") ?? "50", 10);
    const data = await activityService.getActivityByProject({
      db,
      projectId,
      limit,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export default router;
