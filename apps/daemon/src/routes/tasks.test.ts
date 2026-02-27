import { describe, it, expect, vi } from "vitest";
import { taskRoutes, type TaskStoreRoutes } from "./tasks.js";
import type { TaskExecutor } from "../executor/task-executor.js";

const TASK_1 = {
  id: "t1",
  projectId: "p1",
  title: "Fix bug",
  status: "pending",
  priority: "high",
};

function makeStore(overrides?: Partial<TaskStoreRoutes>): TaskStoreRoutes {
  return {
    listTasks: vi.fn().mockResolvedValue([TASK_1]),
    getTask: vi.fn().mockResolvedValue(TASK_1),
    createTask: vi.fn().mockResolvedValue(TASK_1),
    updateTask: vi.fn().mockResolvedValue({ ...TASK_1, status: "done" }),
    ...overrides,
  };
}

function makeExecutor(overrides?: Partial<TaskExecutor>): TaskExecutor {
  return {
    execute: vi.fn().mockResolvedValue({ success: true }),
    cancel: vi.fn().mockResolvedValue(undefined),
    getStatus: vi.fn().mockReturnValue(null),
    ...overrides,
  } as unknown as TaskExecutor;
}

describe("taskRoutes", () => {
  describe("GET /api/tasks", () => {
    it("returns all tasks", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].id).toBe("t1");
    });

    it("passes query filters to store", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      await app.request("/api/tasks?projectId=p1&status=open");
      expect(store.listTasks).toHaveBeenCalledWith({ projectId: "p1", status: "open" });
    });

    it("rejects invalid status with 400", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks?status=pending");
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Invalid status");
    });

    it("passes undefined for missing filters", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      await app.request("/api/tasks");
      expect(store.listTasks).toHaveBeenCalledWith({ projectId: undefined, status: undefined });
    });
  });

  describe("GET /api/tasks/:id", () => {
    it("returns task by id", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.title).toBe("Fix bug");
    });

    it("returns 404 for missing task", async () => {
      const store = makeStore({ getTask: vi.fn().mockResolvedValue(null) });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/missing");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/tasks", () => {
    it("creates task and returns 201", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", title: "New task" }),
      });
      expect(res.status).toBe(201);
      expect(store.createTask).toHaveBeenCalledWith({ projectId: "p1", title: "New task" });
    });
  });

  describe("PATCH /api/tasks/:id", () => {
    it("updates task", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      });
      expect(res.status).toBe(200);
      expect(store.updateTask).toHaveBeenCalledWith("t1", { status: "done" });
    });

    it("returns 404 for missing task", async () => {
      const store = makeStore({ updateTask: vi.fn().mockResolvedValue(null) });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/missing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/tasks/:id/execute", () => {
    it("executes task", async () => {
      const store = makeStore();
      const executor = makeExecutor();
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "POST" });
      expect(res.status).toBe(200);
      expect(executor.execute).toHaveBeenCalledWith("t1");
    });

    it("returns 404 if task not found", async () => {
      const store = makeStore({ getTask: vi.fn().mockResolvedValue(null) });
      const executor = makeExecutor();
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/missing/execute", { method: "POST" });
      expect(res.status).toBe(404);
    });

    it("returns 409 if already running", async () => {
      const store = makeStore();
      const executor = makeExecutor({ getStatus: vi.fn().mockReturnValue({ status: "running" }) });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "POST" });
      expect(res.status).toBe(409);
    });

    it("returns 500 on execution error", async () => {
      const store = makeStore();
      const executor = makeExecutor({ execute: vi.fn().mockRejectedValue(new Error("agent crashed")) });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "POST" });
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toBe("agent crashed");
    });
  });

  describe("DELETE /api/tasks/:id/execute", () => {
    it("cancels execution", async () => {
      const store = makeStore();
      const executor = makeExecutor({ getStatus: vi.fn().mockReturnValue({ status: "running" }) });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "DELETE" });
      expect(res.status).toBe(200);
      expect(executor.cancel).toHaveBeenCalledWith("t1");
    });

    it("returns 404 if no active execution", async () => {
      const store = makeStore();
      const executor = makeExecutor();
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "DELETE" });
      expect(res.status).toBe(404);
    });
  });

  describe("GET /api/tasks/:id/execute/status", () => {
    it("returns execution status", async () => {
      const store = makeStore();
      const executor = makeExecutor({ getStatus: vi.fn().mockReturnValue({ status: "running", progress: 50 }) });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute/status");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe("running");
    });

    it("returns 404 if no active execution", async () => {
      const store = makeStore();
      const executor = makeExecutor();
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute/status");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/tasks/import", () => {
    it("is not available without import support", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: "p1", format: "markdown", content: "# Tasks" }),
      });
      expect(res.status).toBe(404);
    });
  });
});
