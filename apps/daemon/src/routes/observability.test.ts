import { describe, it, expect, vi } from "vitest";
import {
  observabilityRoutes,
  type ObservabilityStoreRoutes,
  type DashboardMetrics,
  type AgentWorkloadEntry,
  type TaskTimelineResult,
  type CycleTimeStats,
  type VelocityTrendPoint,
  type CostTimeseriesPoint,
  type DelegationEvent,
} from "./observability.js";

const DASHBOARD_METRICS: DashboardMetrics = {
  tasksByStatus: { open: 5, in_progress: 2, done: 10 },
  tasksByPriority: { low: 3, medium: 8, high: 6 },
  totalTasks: 17,
  completionRate: 58.8,
  avgCycleTimeMs: 120000,
  medianCycleTimeMs: 100000,
  activeAgentCount: 2,
  totalSessionsToday: 5,
  avgSessionDurationMs: 60000,
  totalCostToday: "1.25",
  totalCostThisWeek: "8.50",
  pendingTaskCount: 5,
  blockedTaskCount: 1,
  tasksCompletedLast7Days: 10,
  tasksCreatedLast7Days: 7,
};

const WORKLOAD: AgentWorkloadEntry[] = [
  {
    agentPlugin: "claude-code",
    activeSessions: 2,
    totalSessionsToday: 5,
    avgDurationMs: 45000,
    totalCost: "3.00",
    currentTasks: [
      {
        taskId: "t1",
        taskTitle: "Fix auth",
        stage: "running",
        startedAt: "2025-01-01T00:00:00Z",
        durationSoFar: 30000,
      },
    ],
  },
];

const TIMELINE: TaskTimelineResult = {
  taskId: "t1",
  taskTitle: "Fix auth",
  status: "done",
  totalDurationMs: 120000,
  stages: [
    { attempt: 1, stage: "creating_workspace", enteredAt: "2025-01-01T00:00:00Z", exitedAt: "2025-01-01T00:00:05Z", durationMs: 5000 },
    { attempt: 1, stage: "building_context", enteredAt: "2025-01-01T00:00:05Z", exitedAt: "2025-01-01T00:00:10Z", durationMs: 5000 },
    { attempt: 1, stage: "running", enteredAt: "2025-01-01T00:00:10Z", exitedAt: "2025-01-01T00:02:00Z", durationMs: 110000 },
  ],
};

const CYCLE_TIME_STATS: CycleTimeStats = {
  buckets: [
    { label: "< 1 min", count: 3 },
    { label: "1-5 min", count: 7 },
    { label: "5-15 min", count: 2 },
  ],
  p50Ms: 120000,
  p75Ms: 300000,
  p90Ms: 600000,
  p95Ms: 900000,
  dailyAvg: [
    { date: "2025-01-01", avgCycleTimeMs: 150000, taskCount: 5 },
  ],
};

const VELOCITY: VelocityTrendPoint[] = [
  { date: "2025-01-01", created: 5, completed: 3, failed: 1 },
  { date: "2025-01-02", created: 3, completed: 4, failed: 0 },
];

const COST_TIMESERIES: CostTimeseriesPoint[] = [
  { timestamp: "2025-01-01", cost: "2.50", inputTokens: 50000, outputTokens: 25000 },
];

const DELEGATIONS: DelegationEvent[] = [
  {
    id: 1,
    type: "task.assigned",
    payload: { taskId: "t1", agentSessionId: "s1" },
    timestamp: "2025-01-01T00:00:00Z",
  },
];

function makeStore(overrides?: Partial<ObservabilityStoreRoutes>): ObservabilityStoreRoutes {
  return {
    getDashboardMetrics: vi.fn().mockResolvedValue(DASHBOARD_METRICS),
    getAgentWorkload: vi.fn().mockResolvedValue(WORKLOAD),
    getTaskTimeline: vi.fn().mockResolvedValue(TIMELINE),
    getCycleTimeStats: vi.fn().mockResolvedValue(CYCLE_TIME_STATS),
    getVelocityTrend: vi.fn().mockResolvedValue(VELOCITY),
    getCostTimeseries: vi.fn().mockResolvedValue(COST_TIMESERIES),
    getDelegations: vi.fn().mockResolvedValue(DELEGATIONS),
    ...overrides,
  };
}

describe("observabilityRoutes", () => {
  describe("GET /api/observability/dashboard", () => {
    it("returns dashboard metrics", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/dashboard");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalTasks).toBe(17);
      expect(body.completionRate).toBe(58.8);
      expect(body.activeAgentCount).toBe(2);
    });

    it("passes projectId filter to store", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/dashboard?projectId=p1");
      expect(store.getDashboardMetrics).toHaveBeenCalledWith("p1");
    });

    it("passes undefined when no projectId", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/dashboard");
      expect(store.getDashboardMetrics).toHaveBeenCalledWith(undefined);
    });
  });

  describe("GET /api/observability/agents/workload", () => {
    it("returns agent workload array", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/agents/workload");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].agentPlugin).toBe("claude-code");
      expect(body[0].activeSessions).toBe(2);
    });
  });

  describe("GET /api/observability/tasks/:id/timeline", () => {
    it("returns task timeline", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/tasks/t1/timeline");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.taskId).toBe("t1");
      expect(body.stages).toHaveLength(3);
      expect(body.totalDurationMs).toBe(120000);
    });

    it("returns 404 when no timeline found", async () => {
      const store = makeStore({
        getTaskTimeline: vi.fn().mockResolvedValue(null),
      });
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/tasks/nonexistent/timeline");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("No timeline found");
    });

    it("passes task ID to store", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/tasks/t42/timeline");
      expect(store.getTaskTimeline).toHaveBeenCalledWith("t42");
    });
  });

  describe("GET /api/observability/cycle-time", () => {
    it("returns cycle time stats", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/cycle-time");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.p50Ms).toBe(120000);
      expect(body.buckets).toHaveLength(3);
    });

    it("parses days param", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/cycle-time?days=7");
      expect(store.getCycleTimeStats).toHaveBeenCalledWith(undefined, 7);
    });

    it("defaults to 30 days", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/cycle-time");
      expect(store.getCycleTimeStats).toHaveBeenCalledWith(undefined, 30);
    });

    it("passes projectId and days", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/cycle-time?projectId=p1&days=14");
      expect(store.getCycleTimeStats).toHaveBeenCalledWith("p1", 14);
    });
  });

  describe("GET /api/observability/velocity", () => {
    it("returns velocity trend", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/velocity");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].created).toBe(5);
      expect(body[0].completed).toBe(3);
    });

    it("parses days param", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/velocity?days=7");
      expect(store.getVelocityTrend).toHaveBeenCalledWith(undefined, 7);
    });

    it("defaults to 14 days", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/velocity");
      expect(store.getVelocityTrend).toHaveBeenCalledWith(undefined, 14);
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/velocity?projectId=p1");
      expect(store.getVelocityTrend).toHaveBeenCalledWith("p1", 14);
    });
  });

  describe("GET /api/observability/delegations", () => {
    it("returns delegation events", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      const res = await app.request("/api/observability/delegations");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].type).toBe("task.assigned");
    });

    it("parses limit param", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/delegations?limit=10");
      expect(store.getDelegations).toHaveBeenCalledWith(undefined, 10);
    });

    it("defaults to 50 limit", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/delegations");
      expect(store.getDelegations).toHaveBeenCalledWith(undefined, 50);
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = observabilityRoutes(store);
      await app.request("/api/observability/delegations?projectId=p1&limit=25");
      expect(store.getDelegations).toHaveBeenCalledWith("p1", 25);
    });
  });
});
