import { Hono } from "hono";

export interface CostRecord {
  id: number;
  sessionId: string;
  inputTokens: number;
  outputTokens: number;
  cost: string;
  model: string;
  timestamp: string;
}

export interface CostSummary {
  totalCost: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  eventCount: number;
}

export interface CostTimeseriesPoint {
  timestamp: string;
  cost: string;
  inputTokens: number;
  outputTokens: number;
}

export interface CostStoreRoutes {
  listCostEvents(filter?: {
    sessionId?: string;
    projectId?: string;
    taskId?: string;
  }): Promise<CostRecord[]>;
  getSummary(filter?: { projectId?: string }): Promise<CostSummary>;
  getTaskBreakdown(
    projectId?: string,
  ): Promise<
    Array<{ taskId: string; taskTitle: string; totalCost: string; eventCount: number }>
  >;
  getCostTimeseries?(projectId?: string, period?: string, days?: number): Promise<CostTimeseriesPoint[]>;
}

export function costRoutes(store: CostStoreRoutes): Hono {
  const app = new Hono();

  // List cost events with optional filters
  app.get("/api/costs", async (c) => {
    const projectId = c.req.query("projectId");
    const taskId = c.req.query("taskId");
    const sessionId = c.req.query("sessionId");
    const events = await store.listCostEvents({ projectId, taskId, sessionId });
    return c.json(events);
  });

  // Cost summary (optionally per-project)
  app.get("/api/costs/summary", async (c) => {
    const projectId = c.req.query("projectId");
    const summary = await store.getSummary(projectId ? { projectId } : undefined);
    return c.json(summary);
  });

  // Per-task cost breakdown (optionally filtered by project)
  app.get("/api/costs/breakdown", async (c) => {
    const projectId = c.req.query("projectId");
    const breakdown = await store.getTaskBreakdown(projectId);
    return c.json(breakdown);
  });

  // Cost timeseries (optionally filtered by project, period, and days)
  app.get("/api/costs/timeseries", async (c) => {
    if (!store.getCostTimeseries) return c.json({ error: "Not implemented" }, 501);
    const projectId = c.req.query("projectId");
    const period = c.req.query("period") ?? "day";
    const days = parseInt(c.req.query("days") ?? "30", 10);
    const data = await store.getCostTimeseries(projectId, period, days);
    return c.json(data);
  });

  return app;
}
