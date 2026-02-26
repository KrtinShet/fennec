import { Hono } from "hono";

export interface TaskStoreRoutes {
  listTasks(filter?: { projectId?: string; status?: string }): Promise<unknown[]>;
  getTask(id: string): Promise<unknown | null>;
  createTask(data: Record<string, unknown>): Promise<unknown>;
  updateTask(id: string, data: Record<string, unknown>): Promise<unknown | null>;
}

export function taskRoutes(store: TaskStoreRoutes): Hono {
  const app = new Hono();

  app.get("/api/tasks", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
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

  return app;
}
