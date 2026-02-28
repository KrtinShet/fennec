import { Hono } from "hono";

// --- Types ---

export interface DashboardMetrics {
  tasksByStatus: Record<string, number>;
  tasksByPriority: Record<string, number>;
  totalTasks: number;
  completionRate: number;
  avgCycleTimeMs: number | null;
  medianCycleTimeMs: number | null;
  activeAgentCount: number;
  totalSessionsToday: number;
  avgSessionDurationMs: number | null;
  totalCostToday: string;
  totalCostThisWeek: string;
  pendingTaskCount: number;
  blockedTaskCount: number;
  tasksCompletedLast7Days: number;
  tasksCreatedLast7Days: number;
}

export interface AgentWorkloadEntry {
  agentPlugin: string;
  activeSessions: number;
  totalSessionsToday: number;
  avgDurationMs: number | null;
  totalCost: string;
  currentTasks: Array<{
    taskId: string;
    taskTitle: string;
    stage: string;
    startedAt: string;
    durationSoFar: number;
  }>;
}

export interface TaskTimelineResult {
  taskId: string;
  taskTitle: string;
  status: string;
  totalDurationMs: number;
  stages: Array<{
    attempt: number;
    stage: string;
    enteredAt: string;
    exitedAt: string | null;
    durationMs: number | null;
  }>;
}

export interface CycleTimeStats {
  buckets: Array<{ label: string; count: number }>;
  p50Ms: number | null;
  p75Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  dailyAvg: Array<{ date: string; avgCycleTimeMs: number; taskCount: number }>;
}

export interface VelocityTrendPoint {
  date: string;
  created: number;
  completed: number;
  failed: number;
}

export interface CostTimeseriesPoint {
  timestamp: string;
  cost: string;
  inputTokens: number;
  outputTokens: number;
}

export interface DelegationEvent {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

// --- Store interface ---

export interface ObservabilityStoreRoutes {
  getDashboardMetrics(projectId?: string): Promise<DashboardMetrics>;
  getAgentWorkload(): Promise<AgentWorkloadEntry[]>;
  getTaskTimeline(taskId: string): Promise<TaskTimelineResult | null>;
  getCycleTimeStats(projectId?: string, days?: number): Promise<CycleTimeStats>;
  getVelocityTrend(projectId?: string, days?: number): Promise<VelocityTrendPoint[]>;
  getCostTimeseries(projectId?: string, period?: string, days?: number): Promise<CostTimeseriesPoint[]>;
  getDelegations(projectId?: string, limit?: number): Promise<DelegationEvent[]>;
}

// --- Routes ---

export function observabilityRoutes(store: ObservabilityStoreRoutes): Hono {
  const app = new Hono();

  app.get("/api/observability/dashboard", async (c) => {
    const projectId = c.req.query("projectId");
    const metrics = await store.getDashboardMetrics(projectId);
    return c.json(metrics);
  });

  app.get("/api/observability/agents/workload", async (c) => {
    const workload = await store.getAgentWorkload();
    return c.json(workload);
  });

  app.get("/api/observability/tasks/:id/timeline", async (c) => {
    const taskId = c.req.param("id");
    const timeline = await store.getTaskTimeline(taskId);
    if (!timeline) return c.json({ error: "No timeline found" }, 404);
    return c.json(timeline);
  });

  app.get("/api/observability/cycle-time", async (c) => {
    const projectId = c.req.query("projectId");
    const days = parseInt(c.req.query("days") ?? "30", 10);
    const stats = await store.getCycleTimeStats(projectId, days);
    return c.json(stats);
  });

  app.get("/api/observability/velocity", async (c) => {
    const projectId = c.req.query("projectId");
    const days = parseInt(c.req.query("days") ?? "14", 10);
    const trend = await store.getVelocityTrend(projectId, days);
    return c.json(trend);
  });

  app.get("/api/observability/delegations", async (c) => {
    const projectId = c.req.query("projectId");
    const limit = parseInt(c.req.query("limit") ?? "50", 10);
    const delegations = await store.getDelegations(projectId, limit);
    return c.json(delegations);
  });

  return app;
}
