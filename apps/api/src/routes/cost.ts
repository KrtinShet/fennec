import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  getCostsByProject,
  getCostByWorkspace,
  getCostByThread,
  getCostByTimePeriod,
  getCostByModel,
} from "../services/cost";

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

// GET /workspaces/:workspaceId/costs
costRoutes.get("/workspaces/:workspaceId/costs", async (c) => {
  try {
    const { workspaceId } = c.req.param();
    const from = c.req.query("from");
    const to = c.req.query("to");
    const db = getDb();
    const data = await getCostByWorkspace({
      db,
      workspaceId,
      timeRange: {
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      },
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /threads/:threadId/costs
costRoutes.get("/threads/:threadId/costs", async (c) => {
  try {
    const { threadId } = c.req.param();
    const db = getDb();
    const data = await getCostByThread({ db, threadId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/costs/time-series?groupBy=day|week|month
costRoutes.get("/workspaces/:workspaceId/costs/time-series", async (c) => {
  try {
    const { workspaceId } = c.req.param();
    const groupBy = (c.req.query("groupBy") ?? "day") as
      | "day"
      | "week"
      | "month";
    const from = c.req.query("from");
    const to = c.req.query("to");
    const db = getDb();
    const data = await getCostByTimePeriod({
      db,
      workspaceId,
      groupBy,
      timeRange: {
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      },
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:workspaceId/costs/by-model
costRoutes.get("/workspaces/:workspaceId/costs/by-model", async (c) => {
  try {
    const { workspaceId } = c.req.param();
    const from = c.req.query("from");
    const to = c.req.query("to");
    const db = getDb();
    const data = await getCostByModel({
      db,
      workspaceId,
      timeRange: {
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      },
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { costRoutes };
