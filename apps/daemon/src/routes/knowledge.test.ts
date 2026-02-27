import { describe, it, expect, vi } from "vitest";
import { knowledgeRoutes, type KnowledgeSearchStore } from "./knowledge.js";

const RESULT_1 = {
  id: "k1",
  projectId: "p1",
  type: "decision",
  content: "Use PostgreSQL for persistence",
  metadata: { tags: ["database"] },
  score: 0.95,
  createdAt: "2025-01-01T00:00:00Z",
};

function makeStore(overrides?: Partial<KnowledgeSearchStore>): KnowledgeSearchStore {
  return {
    search: vi.fn().mockResolvedValue([RESULT_1]),
    ...overrides,
  };
}

describe("knowledgeRoutes", () => {
  describe("GET /api/knowledge/search", () => {
    it("returns search results", async () => {
      const store = makeStore();
      const app = knowledgeRoutes(store);
      const res = await app.request("/api/knowledge/search?q=postgres");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].score).toBe(0.95);
    });

    it("passes all parameters to store", async () => {
      const store = makeStore();
      const app = knowledgeRoutes(store);
      await app.request("/api/knowledge/search?q=auth&projectId=p1&limit=5");
      expect(store.search).toHaveBeenCalledWith("auth", "p1", 5);
    });

    it("returns 400 when q parameter missing", async () => {
      const store = makeStore();
      const app = knowledgeRoutes(store);
      const res = await app.request("/api/knowledge/search");
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toContain("q query parameter");
    });

    it("passes undefined for optional params", async () => {
      const store = makeStore();
      const app = knowledgeRoutes(store);
      await app.request("/api/knowledge/search?q=test");
      expect(store.search).toHaveBeenCalledWith("test", undefined, undefined);
    });
  });
});
