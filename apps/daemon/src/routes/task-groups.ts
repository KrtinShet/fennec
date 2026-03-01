import { Hono } from "hono";
import type { TaskExecutor } from "../executor/task-executor.js";

export interface TaskGroupStoreRoutes {
  list(filter?: { projectId?: string; status?: string }): Promise<unknown[]>;
  get(id: string): Promise<unknown | null>;
  getWithTasks(id: string): Promise<unknown | null>;
  create(data: { projectId: string; title: string; description?: string; proposalId?: string }): Promise<unknown>;
  update(id: string, data: Record<string, unknown>): Promise<unknown | null>;
  addTask(taskId: string, groupId: string): Promise<unknown | null>;
  removeTask(taskId: string): Promise<unknown | null>;
  getGroupTasks(groupId: string): Promise<unknown[]>;
  delete(id: string): Promise<boolean>;
}

export function taskGroupRoutes(store: TaskGroupStoreRoutes, taskExecutor?: TaskExecutor): Hono {
  const app = new Hono();

  // List task groups
  app.get("/api/task-groups", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
    const groups = await store.list({ projectId, status });
    return c.json(groups);
  });

  // Get task group with tasks
  app.get("/api/task-groups/:id", async (c) => {
    const id = c.req.param("id");
    const group = await store.getWithTasks(id);
    if (!group) return c.json({ error: "Task group not found" }, 404);
    return c.json(group);
  });

  // Create task group
  app.post("/api/task-groups", async (c) => {
    const body = await c.req.json<{ projectId?: string; title?: string; description?: string }>();
    if (!body.projectId || !body.title) {
      return c.json({ error: "projectId and title are required" }, 400);
    }

    const group = await store.create({
      projectId: body.projectId,
      title: body.title,
      description: body.description,
    });
    return c.json(group, 201);
  });

  // Update task group
  app.patch("/api/task-groups/:id", async (c) => {
    const id = c.req.param("id");
    const body = await c.req.json<Record<string, unknown>>();
    const updated = await store.update(id, body);
    if (!updated) return c.json({ error: "Task group not found" }, 404);
    return c.json(updated);
  });

  // Add task to group
  app.post("/api/task-groups/:id/tasks", async (c) => {
    const groupId = c.req.param("id");
    const body = await c.req.json<{ taskId?: string }>();
    if (!body.taskId) {
      return c.json({ error: "taskId is required" }, 400);
    }

    const group = await store.get(groupId);
    if (!group) return c.json({ error: "Task group not found" }, 404);

    const task = await store.addTask(body.taskId, groupId);
    if (!task) return c.json({ error: "Task not found" }, 404);
    return c.json(task);
  });

  // Remove task from group
  app.delete("/api/task-groups/:id/tasks/:taskId", async (c) => {
    const taskId = c.req.param("taskId");
    const task = await store.removeTask(taskId);
    if (!task) return c.json({ error: "Task not found" }, 404);
    return c.json(task);
  });

  // Execute task group
  app.post("/api/task-groups/:id/execute", async (c) => {
    if (!taskExecutor) {
      return c.json({ error: "Task executor not available" }, 503);
    }

    const groupId = c.req.param("id");
    const group = await store.get(groupId);
    if (!group) return c.json({ error: "Task group not found" }, 404);

    const groupTasks = await store.getGroupTasks(groupId);
    if ((groupTasks as unknown[]).length === 0) {
      return c.json({ error: "Task group has no tasks" }, 400);
    }

    // Fire-and-forget
    void taskExecutor.executeGroup(groupId).catch(() => {
      // Errors emitted via EventBus
    });

    return c.json({
      groupId,
      status: "executing",
      statusUrl: `/api/task-groups/${groupId}`,
    }, 202);
  });

  // Delete task group
  app.delete("/api/task-groups/:id", async (c) => {
    const id = c.req.param("id");
    const deleted = await store.delete(id);
    if (!deleted) return c.json({ error: "Task group not found" }, 404);
    return c.json({ deleted: true });
  });

  return app;
}
