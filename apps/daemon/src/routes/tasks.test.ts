import { describe, it, expect, vi } from "vitest";
import { taskRoutes, type TaskStoreRoutes, type DependencyStoreRoutes } from "./tasks.js";
import type { TaskExecutor } from "../executor/task-executor.js";

const TASK_1 = {
  id: "t1",
  projectId: "p1",
  title: "Fix bug",
  status: "pending",
  priority: "high",
};

const TASK_2 = {
  id: "t2",
  projectId: "p1",
  title: "Write tests",
  status: "open",
  priority: "medium",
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

function makeStoreWithDeps(overrides?: Partial<TaskStoreRoutes & DependencyStoreRoutes>): TaskStoreRoutes & DependencyStoreRoutes {
  return {
    listTasks: vi.fn().mockResolvedValue([TASK_1]),
    getTask: vi.fn().mockImplementation(async (id: string) => {
      if (id === "t1") return TASK_1;
      if (id === "t2") return TASK_2;
      return null;
    }),
    createTask: vi.fn().mockResolvedValue(TASK_1),
    updateTask: vi.fn().mockResolvedValue({ ...TASK_1, status: "done" }),
    getDependencies: vi.fn().mockResolvedValue({ dependsOn: [TASK_2], blockedBy: [] }),
    createDependency: vi.fn().mockResolvedValue({ id: 1, taskId: "t1", dependsOnTaskId: "t2" }),
    removeDependency: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

function makeExecutor(overrides?: Partial<TaskExecutor>): TaskExecutor {
  return {
    execute: vi.fn().mockResolvedValue({ success: true }),
    cancel: vi.fn().mockResolvedValue(undefined),
    getStatus: vi.fn().mockReturnValue(null),
    activeCount: vi.fn().mockReturnValue(0),
    sendToAgent: vi.fn().mockResolvedValue(undefined),
    getEmitter: vi.fn().mockReturnValue(undefined),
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
      expect(store.listTasks).toHaveBeenCalledWith({ projectId: "p1", status: "open", priority: undefined });
    });

    it("passes priority filter to store", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      await app.request("/api/tasks?priority=high");
      expect(store.listTasks).toHaveBeenCalledWith({ projectId: undefined, status: undefined, priority: "high" });
    });

    it("rejects invalid status with 400", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks?status=pending");
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Invalid status");
    });

    it("rejects invalid priority with 400", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks?priority=critical");
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Invalid priority");
    });

    it("passes undefined for missing filters", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      await app.request("/api/tasks");
      expect(store.listTasks).toHaveBeenCalledWith({ projectId: undefined, status: undefined, priority: undefined });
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
    it("executes task and returns 202 with status URLs", async () => {
      const store = makeStore();
      const executor = makeExecutor();
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "POST" });
      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body.taskId).toBe("t1");
      expect(body.status).toBe("queued");
      expect(body.statusUrl).toBe("/api/tasks/t1/execute/status");
      expect(body.streamUrl).toBe("/api/tasks/t1/execute/stream");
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

    it("returns 202 even if execute will fail (fire-and-forget)", async () => {
      const store = makeStore();
      const executor = makeExecutor({ execute: vi.fn().mockRejectedValue(new Error("agent crashed")) });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute", { method: "POST" });
      // Fire-and-forget: always returns 202 immediately; errors go through emitter/EventBus
      expect(res.status).toBe(202);
      const body = await res.json();
      expect(body.taskId).toBe("t1");
      expect(body.status).toBe("queued");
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
      const executor = makeExecutor({
        getStatus: vi.fn().mockReturnValue({
          taskId: "t1",
          stage: "running",
          startedAt: 1700000000000,
          attempt: 1,
          handle: { sessionId: "t1", pid: 12345 },
        }),
      });
      const app = taskRoutes(store, executor);
      const res = await app.request("/api/tasks/t1/execute/status");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.taskId).toBe("t1");
      expect(body.stage).toBe("running");
      expect(body.attempt).toBe(1);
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

  describe("GET /api/tasks/:id/dependencies", () => {
    it("returns dependencies for a task", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.dependsOn).toHaveLength(1);
      expect(body.dependsOn[0].id).toBe("t2");
      expect(body.blockedBy).toHaveLength(0);
    });

    it("returns 404 for missing task", async () => {
      const store = makeStoreWithDeps({
        getTask: vi.fn().mockResolvedValue(null),
      });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/missing/dependencies");
      expect(res.status).toBe(404);
    });

    it("is not available without dependency support", async () => {
      const store = makeStore();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies");
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/tasks/:id/dependencies", () => {
    it("creates a dependency and returns 201", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dependsOnTaskId: "t2" }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.id).toBe(1);
      expect(body.taskId).toBe("t1");
      expect(body.dependsOnTaskId).toBe("t2");
      expect(store.createDependency).toHaveBeenCalledWith("t1", "t2");
    });

    it("returns 404 if source task not found", async () => {
      const store = makeStoreWithDeps({
        getTask: vi.fn().mockResolvedValue(null),
      });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/missing/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dependsOnTaskId: "t2" }),
      });
      expect(res.status).toBe(404);
    });

    it("returns 400 if dependsOnTaskId is missing", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("dependsOnTaskId is required");
    });

    it("returns 400 if task depends on itself", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dependsOnTaskId: "t1" }),
      });
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("cannot depend on itself");
    });

    it("returns 404 if dependency target task not found", async () => {
      const store = makeStoreWithDeps({
        getTask: vi.fn().mockImplementation(async (id: string) => {
          if (id === "t1") return TASK_1;
          return null;
        }),
      });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dependsOnTaskId: "nonexistent" }),
      });
      expect(res.status).toBe(404);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("target task not found");
    });
  });

  describe("DELETE /api/tasks/:id/dependencies/:depId", () => {
    it("deletes a dependency", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies/1", { method: "DELETE" });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.deleted).toBe(true);
      expect(store.removeDependency).toHaveBeenCalledWith(1);
    });

    it("returns 404 for missing task", async () => {
      const store = makeStoreWithDeps({
        getTask: vi.fn().mockResolvedValue(null),
      });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/missing/dependencies/1", { method: "DELETE" });
      expect(res.status).toBe(404);
    });

    it("returns 400 for invalid dep ID", async () => {
      const store = makeStoreWithDeps();
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies/abc", { method: "DELETE" });
      expect(res.status).toBe(400);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Invalid dependency ID");
    });

    it("returns 404 if dependency not found", async () => {
      const store = makeStoreWithDeps({
        removeDependency: vi.fn().mockResolvedValue(false),
      });
      const app = taskRoutes(store);
      const res = await app.request("/api/tasks/t1/dependencies/999", { method: "DELETE" });
      expect(res.status).toBe(404);
      const body = await res.json() as { error: string };
      expect(body.error).toContain("Dependency not found");
    });
  });
});
