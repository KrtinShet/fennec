import { describe, it, expect, vi } from "vitest";
import { projectRoutes, type ProjectStore, type ProjectRecord } from "./projects.js";

const PROJECT_1: ProjectRecord = {
  id: "p1",
  name: "test-project",
  repoPath: "/tmp/test-project",
  description: "A test project",
  config: null,
  createdAt: new Date("2025-01-01"),
  updatedAt: new Date("2025-01-01"),
};

function makeStore(overrides?: Partial<ProjectStore>): ProjectStore {
  return {
    listProjects: vi.fn().mockResolvedValue([PROJECT_1]),
    getProject: vi.fn().mockResolvedValue(PROJECT_1),
    createProject: vi.fn().mockResolvedValue(PROJECT_1),
    updateProject: vi.fn().mockResolvedValue({ ...PROJECT_1, name: "updated" }),
    updateProjectConfig: vi.fn().mockResolvedValue({ ...PROJECT_1, config: { scanResult: {} } }),
    ...overrides,
  };
}

describe("projectRoutes", () => {
  describe("GET /api/projects", () => {
    it("returns project list", async () => {
      const store = makeStore();
      const app = projectRoutes(store);
      const res = await app.request("/api/projects");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].id).toBe("p1");
    });

    it("returns empty array when no projects", async () => {
      const store = makeStore({ listProjects: vi.fn().mockResolvedValue([]) });
      const app = projectRoutes(store);
      const res = await app.request("/api/projects");
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe("GET /api/projects/:id", () => {
    it("returns project by id", async () => {
      const store = makeStore();
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/p1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.name).toBe("test-project");
    });

    it("returns 404 for missing project", async () => {
      const store = makeStore({ getProject: vi.fn().mockResolvedValue(null) });
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/missing");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toContain("not found");
    });
  });

  describe("POST /api/projects", () => {
    it("creates project and returns 201", async () => {
      const store = makeStore();
      const app = projectRoutes(store);
      const res = await app.request("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "new-project", path: "/tmp/new" }),
      });
      expect(res.status).toBe(201);
      expect(store.createProject).toHaveBeenCalledWith({ name: "new-project", path: "/tmp/new" });
    });
  });

  describe("PATCH /api/projects/:id", () => {
    it("updates project name", async () => {
      const store = makeStore();
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/p1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "new-name" }),
      });
      expect(res.status).toBe(200);
      expect(store.updateProject).toHaveBeenCalledWith("p1", { name: "new-name" });
    });

    it("updates project config with merge", async () => {
      const projectWithConfig = { ...PROJECT_1, config: { existing: "value" } };
      const store = makeStore({
        getProject: vi.fn().mockResolvedValue(projectWithConfig),
      });
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/p1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: { defaultAgent: "claude-code" } }),
      });
      expect(res.status).toBe(200);
      expect(store.updateProject).toHaveBeenCalledWith("p1", {
        config: { existing: "value", defaultAgent: "claude-code" },
      });
    });

    it("returns 404 for missing project", async () => {
      const store = makeStore({ getProject: vi.fn().mockResolvedValue(null) });
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "x" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/projects/:id/scan", () => {
    it("returns 404 if project not found", async () => {
      const store = makeStore({ getProject: vi.fn().mockResolvedValue(null) });
      const app = projectRoutes(store);
      const res = await app.request("/api/projects/missing/scan", { method: "POST" });
      expect(res.status).toBe(404);
    });
  });
});
