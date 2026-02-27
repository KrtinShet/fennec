import { Hono } from "hono";
import { importTasks, type ImportTaskStore } from "../import/index.js";
import type { TaskExecutor } from "../executor/task-executor.js";

export interface TaskStoreRoutes {
  listTasks(filter?: { projectId?: string; status?: string }): Promise<unknown[]>;
  getTask(id: string): Promise<unknown | null>;
  createTask(data: Record<string, unknown>): Promise<unknown>;
  updateTask(id: string, data: Record<string, unknown>): Promise<unknown | null>;
}

function hasImportSupport(store: TaskStoreRoutes): store is TaskStoreRoutes & ImportTaskStore {
  return "addDependency" in store && typeof (store as Record<string, unknown>)["addDependency"] === "function";
}

export function taskRoutes(store: TaskStoreRoutes, taskExecutor?: TaskExecutor): Hono {
  const app = new Hono();

  const VALID_STATUSES = ["open", "assigned", "in_progress", "review", "done", "closed"];

  app.get("/api/tasks", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
    if (status && !VALID_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status '${status}'. Valid: ${VALID_STATUSES.join(", ")}` }, 400);
    }
    const tasks = await store.listTasks({ projectId, status });
    return c.json(tasks);
  });

  app.get("/api/tasks/:id", async (c) => {
    const task = await store.getTask(c.req.param("id"));
    if (!task) {
      return c.json({ error: "Task not found" }, 404);
    }
    return c.json(task);
  });

  app.post("/api/tasks", async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    const task = await store.createTask(body);
    return c.json(task, 201);
  });

  app.patch("/api/tasks/:id", async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    const task = await store.updateTask(c.req.param("id"), body);
    if (!task) {
      return c.json({ error: "Task not found" }, 404);
    }
    return c.json(task);
  });

  // POST /api/tasks/:id/execute — trigger task execution
  if (taskExecutor) {
    app.post("/api/tasks/:id/execute", async (c) => {
      const taskId = c.req.param("id");
      const task = await store.getTask(taskId);
      if (!task) {
        return c.json({ error: "Task not found" }, 404);
      }

      // Check if already running
      const existing = taskExecutor.getStatus(taskId);
      if (existing) {
        return c.json({ error: "Task is already being executed", status: existing }, 409);
      }

      try {
        const result = await taskExecutor.execute(taskId);
        return c.json(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return c.json({ error: message }, 500);
      }
    });

    app.delete("/api/tasks/:id/execute", async (c) => {
      const taskId = c.req.param("id");
      const status = taskExecutor.getStatus(taskId);
      if (!status) {
        return c.json({ error: "No active execution for this task" }, 404);
      }

      try {
        await taskExecutor.cancel(taskId);
        return c.json({ cancelled: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return c.json({ error: message }, 500);
      }
    });

    app.get("/api/tasks/:id/execute/status", async (c) => {
      const taskId = c.req.param("id");
      const status = taskExecutor.getStatus(taskId);
      if (!status) {
        return c.json({ error: "No active execution for this task" }, 404);
      }
      return c.json(status);
    });
  }

  // POST /api/tasks/import — bulk import from markdown or YAML
  if (hasImportSupport(store)) {
    const importStore = store;

    app.post("/api/tasks/import", async (c) => {
      const body = await c.req.json<{ projectId?: string; format?: string; content?: string }>();

      if (!body.projectId || typeof body.projectId !== "string") {
        return c.json({ error: "projectId is required" }, 400);
      }
      if (!body.content || typeof body.content !== "string") {
        return c.json({ error: "content is required" }, 400);
      }
      if (body.format !== "markdown" && body.format !== "yaml") {
        return c.json({ error: "format must be 'markdown' or 'yaml'" }, 400);
      }

      const result = await importTasks(importStore, body.projectId, body.format, body.content);
      return c.json(result, 201);
    });
  }

  return app;
}
