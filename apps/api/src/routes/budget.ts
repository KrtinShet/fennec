import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  checkBudgetUtilization,
  updateBudgetSettings,
} from "../services/budget";

const budgetRoutes = new Hono<AuthEnv>();

// GET /workspaces/:workspaceId/budget
budgetRoutes.get("/workspaces/:workspaceId/budget", async (c) => {
  try {
    const { workspaceId } = c.req.param();
    const db = getDb();
    const utilization = await checkBudgetUtilization({ db, workspaceId });
    return c.json({ data: utilization });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /workspaces/:workspaceId/budget
budgetRoutes.put("/workspaces/:workspaceId/budget", async (c) => {
  try {
    const { workspaceId } = c.req.param();
    const body = await c.req.json();
    const db = getDb();
    const updated = await updateBudgetSettings({
      db,
      workspaceId,
      settings: {
        budgetDailyUsd: body.budgetDailyUsd ?? null,
        budgetWeeklyUsd: body.budgetWeeklyUsd ?? null,
        budgetMonthlyUsd: body.budgetMonthlyUsd ?? null,
        budgetHardStop: body.budgetHardStop ?? false,
        budgetAutoDowngrade: body.budgetAutoDowngrade ?? false,
      },
    });
    return c.json({ data: updated, message: "Budget settings updated" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { budgetRoutes };
