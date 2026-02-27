import { describe, it, expect, vi } from "vitest";
import { decisionRoutes, type DecisionStore, type DecisionRecord } from "./decisions.js";

const DECISION_1: DecisionRecord = {
  id: "dec1",
  projectId: "p1",
  title: "Use PostgreSQL",
  rationale: "Better JSON support",
  context: "Evaluated MySQL vs PostgreSQL",
  createdAt: "2025-01-01T00:00:00Z",
};

function makeStore(overrides?: Partial<DecisionStore>): DecisionStore {
  return {
    listDecisions: vi.fn().mockResolvedValue([DECISION_1]),
    getDecision: vi.fn().mockResolvedValue(DECISION_1),
    createDecision: vi.fn().mockResolvedValue(DECISION_1),
    ...overrides,
  };
}

describe("decisionRoutes", () => {
  describe("GET /api/decisions", () => {
    it("returns decisions list", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe("Use PostgreSQL");
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      await app.request("/api/decisions?projectId=p1");
      expect(store.listDecisions).toHaveBeenCalledWith("p1");
    });
  });

  describe("GET /api/decisions/:id", () => {
    it("returns decision by id", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions/dec1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.rationale).toBe("Better JSON support");
    });

    it("returns 404 for missing decision", async () => {
      const store = makeStore({ getDecision: vi.fn().mockResolvedValue(null) });
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/decisions", () => {
    it("creates decision and returns 201", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "Use Redis", rationale: "Fast caching" }),
      });
      expect(res.status).toBe(201);
      expect(store.createDecision).toHaveBeenCalledWith({
        projectId: "p1",
        title: "Use Redis",
        rationale: "Fast caching",
      });
    });

    it("returns 400 when projectId missing", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No project" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when title missing", async () => {
      const store = makeStore();
      const app = decisionRoutes(store);
      const res = await app.request("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1" }),
      });
      expect(res.status).toBe(400);
    });
  });
});
