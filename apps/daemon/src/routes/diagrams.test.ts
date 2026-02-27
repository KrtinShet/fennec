import { describe, it, expect, vi } from "vitest";
import { diagramRoutes, type DiagramStore, type DiagramRecord } from "./diagrams.js";

const DIAGRAM_1: DiagramRecord = {
  id: "d1",
  projectId: "p1",
  title: "Auth Flow",
  type: "mermaid",
  content: "graph TD; A-->B;",
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

function makeStore(overrides?: Partial<DiagramStore>): DiagramStore {
  return {
    listDiagrams: vi.fn().mockResolvedValue([DIAGRAM_1]),
    getDiagram: vi.fn().mockResolvedValue(DIAGRAM_1),
    createDiagram: vi.fn().mockResolvedValue(DIAGRAM_1),
    updateDiagram: vi.fn().mockResolvedValue({ ...DIAGRAM_1, title: "Updated" }),
    deleteDiagram: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe("diagramRoutes", () => {
  describe("GET /api/diagrams", () => {
    it("returns diagrams list", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].title).toBe("Auth Flow");
    });

    it("passes projectId filter", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      await app.request("/api/diagrams?projectId=p1");
      expect(store.listDiagrams).toHaveBeenCalledWith("p1");
    });

    it("passes undefined when no projectId", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      await app.request("/api/diagrams");
      expect(store.listDiagrams).toHaveBeenCalledWith(undefined);
    });
  });

  describe("GET /api/diagrams/:id", () => {
    it("returns diagram by id", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/d1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.type).toBe("mermaid");
    });

    it("returns 404 for missing diagram", async () => {
      const store = makeStore({ getDiagram: vi.fn().mockResolvedValue(null) });
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/diagrams", () => {
    it("creates diagram and returns 201", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "New", type: "flowchart", content: "A-->B" }),
      });
      expect(res.status).toBe(201);
    });

    it("returns 400 when projectId missing", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No project", type: "mermaid", content: "x" }),
      });
      expect(res.status).toBe(400);
    });

    it("returns 400 when title/type/content missing", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1" }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("PATCH /api/diagrams/:id", () => {
    it("updates diagram", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/d1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(200);
      expect(store.updateDiagram).toHaveBeenCalledWith("d1", { title: "Updated" });
    });

    it("returns 404 for missing diagram", async () => {
      const store = makeStore({ updateDiagram: vi.fn().mockResolvedValue(null) });
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Updated" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/diagrams/:id", () => {
    it("deletes diagram", async () => {
      const store = makeStore();
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/d1", { method: "DELETE" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
    });

    it("returns 404 for missing diagram", async () => {
      const store = makeStore({ deleteDiagram: vi.fn().mockResolvedValue(false) });
      const app = diagramRoutes(store);
      const res = await app.request("/api/diagrams/missing", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });
});
