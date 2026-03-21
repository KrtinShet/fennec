import { Hono } from "hono";
import type { BudgetManager, BudgetConfig } from "../services/budget-manager.js";

export function budgetRoutes(budgetManager: BudgetManager): Hono {
  const app = new Hono();

  // Get budget status for a project
  app.get("/api/budgets/:projectId", (c) => {
    const projectId = c.req.param("projectId");
    const status = budgetManager.getStatus(projectId);
    return c.json(status);
  });

  // Set or update budget for a project
  app.post("/api/budgets/:projectId", async (c) => {
    const projectId = c.req.param("projectId");
    const body = await c.req.json<{
      ceilingDollars?: number;
      enforcement?: string;
      alertThresholds?: number[];
    }>();

    if (body.ceilingDollars == null || typeof body.ceilingDollars !== "number") {
      return c.json({ error: "ceilingDollars is required and must be a number" }, 400);
    }

    if (body.ceilingDollars < 0) {
      return c.json({ error: "ceilingDollars must be non-negative" }, 400);
    }

    const validEnforcements = ["warn", "pause", "halt"];
    const enforcement = body.enforcement ?? "warn";
    if (!validEnforcements.includes(enforcement)) {
      return c.json(
        { error: `enforcement must be one of: ${validEnforcements.join(", ")}` },
        400,
      );
    }

    const config: BudgetConfig = {
      projectId,
      ceilingDollars: body.ceilingDollars,
      enforcement: enforcement as BudgetConfig["enforcement"],
      alertThresholds: body.alertThresholds ?? [0.5, 0.75, 0.9],
    };

    budgetManager.setBudget(config);

    const status = budgetManager.getStatus(projectId);
    return c.json(status, 201);
  });

  // Get cost entries for a project
  app.get("/api/budgets/:projectId/entries", (c) => {
    const projectId = c.req.param("projectId");
    const entries = budgetManager.getProjectCosts(projectId);
    return c.json(entries);
  });

  // Remove budget tracking for a project
  app.delete("/api/budgets/:projectId", (c) => {
    const projectId = c.req.param("projectId");
    budgetManager.removeBudget(projectId);
    return c.json({ deleted: true });
  });

  return app;
}
