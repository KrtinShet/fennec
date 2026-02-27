import { describe, it, expect, vi } from "vitest";
import { costRoutes, type CostStoreRoutes, type CostRecord, type CostSummary } from "./costs.js";

const COST_EVENT: CostRecord = {
  id: 1,
  sessionId: "s1",
  inputTokens: 1000,
  outputTokens: 500,
  cost: "0.015",
  model: "claude-sonnet-4-20250514",
  timestamp: "2025-01-01T00:00:00Z",
};

const SUMMARY: CostSummary = {
  totalCost: "1.50",
  totalInputTokens: 100000,
  totalOutputTokens: 50000,
  eventCount: 10,
};

function makeStore(overrides?: Partial<CostStoreRoutes>): CostStoreRoutes {
  return {
    listCostEvents: vi.fn().mockResolvedValue([COST_EVENT]),
    getSummary: vi.fn().mockResolvedValue(SUMMARY),
    getTaskBreakdown: vi.fn().mockResolvedValue([
      { taskId: "t1", taskTitle: "Fix bug", totalCost: "0.50", eventCount: 3 },
    ]),
    ...overrides,
  };
}

describe("costRoutes", () => {
  describe("GET /api/costs", () => {
    it("returns cost events", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      const res = await app.request("/api/costs");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].cost).toBe("0.015");
    });

    it("passes all filters to store", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      await app.request("/api/costs?projectId=p1&taskId=t1&sessionId=s1");
      expect(store.listCostEvents).toHaveBeenCalledWith({
        projectId: "p1",
        taskId: "t1",
        sessionId: "s1",
      });
    });
  });

  describe("GET /api/costs/summary", () => {
    it("returns cost summary", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      const res = await app.request("/api/costs/summary");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalCost).toBe("1.50");
      expect(body.eventCount).toBe(10);
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      await app.request("/api/costs/summary?projectId=p1");
      expect(store.getSummary).toHaveBeenCalledWith({ projectId: "p1" });
    });

    it("passes undefined when no projectId", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      await app.request("/api/costs/summary");
      expect(store.getSummary).toHaveBeenCalledWith(undefined);
    });
  });

  describe("GET /api/costs/breakdown", () => {
    it("returns per-task breakdown", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      const res = await app.request("/api/costs/breakdown");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].taskTitle).toBe("Fix bug");
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = costRoutes(store);
      await app.request("/api/costs/breakdown?projectId=p1");
      expect(store.getTaskBreakdown).toHaveBeenCalledWith("p1");
    });
  });
});
