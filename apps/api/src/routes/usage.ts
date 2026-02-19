import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  getWorkspaceUsageSummary,
  getWorkspaceUsageBreakdown,
} from "../services/cost";
import {
  checkBudgetUtilization,
  updateBudgetSettings,
} from "../services/budget";

const usageRoutes = new Hono<AuthEnv>();

// GET /workspaces/:id/usage — token usage and USD cost summary
usageRoutes.get("/workspaces/:id/usage", async (c) => {
  try {
    const { id } = c.req.param();
    const from = c.req.query("from");
    const to = c.req.query("to");
    const groupBy = (c.req.query("groupBy") ?? "day") as
      | "day"
      | "week"
      | "month";
    const db = getDb();

    const [usage, budget] = await Promise.all([
      getWorkspaceUsageSummary({
        db,
        workspaceId: id,
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
        groupBy,
      }),
      checkBudgetUtilization({ db, workspaceId: id }),
    ]);

    return c.json({ data: { ...usage, budget } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /workspaces/:id/usage/breakdown — per-thread cost breakdown
usageRoutes.get("/workspaces/:id/usage/breakdown", async (c) => {
  try {
    const { id } = c.req.param();
    const from = c.req.query("from");
    const to = c.req.query("to");
    const limit = c.req.query("limit");
    const db = getDb();

    const breakdown = await getWorkspaceUsageBreakdown({
      db,
      workspaceId: id,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      limit: limit ? parseInt(limit, 10) : 20,
    });

    return c.json({ data: breakdown });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /workspaces/:id/budget — set monthly budget limit with alert threshold
usageRoutes.post("/workspaces/:id/budget", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const db = getDb();

    const updated = await updateBudgetSettings({
      db,
      workspaceId: id,
      settings: {
        budgetMonthlyUsd: body.monthlyLimitUsd ?? null,
        budgetDailyUsd: body.dailyLimitUsd ?? null,
        budgetWeeklyUsd: body.weeklyLimitUsd ?? null,
        budgetHardStop: body.hardStop ?? false,
        budgetAutoDowngrade: body.autoDowngrade ?? false,
      },
    });

    return c.json({ data: updated, message: "Budget settings updated" });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { usageRoutes };
