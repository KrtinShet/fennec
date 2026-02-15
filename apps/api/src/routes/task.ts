import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  getTasksByProject,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  assignTask,
  retryTask,
} from "../services/task";
import { broadcastTaskUpdate } from "@fennec/realtime";
import { getChannelManager } from "../lib/realtime";

const taskRoutes = new Hono<AuthEnv>();

// GET /projects/:projectId/tasks
taskRoutes.get("/projects/:projectId/tasks", async (c) => {
  try {
    const { projectId } = c.req.param();
    const status = c.req.query("status");
    const priority = c.req.query("priority");
    const db = getDb();
    const tasks = await getTasksByProject({ db, projectId, status, priority });
    return c.json({ data: tasks });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /projects/:projectId/tasks
taskRoutes.post("/projects/:projectId/tasks", async (c) => {
  try {
    const { projectId } = c.req.param();
    const body = await c.req.json();
    const db = getDb();
    const created = await createTask({
      db,
      projectId,
      workspaceId: body.workspaceId,
      title: body.title,
      description: body.description,
      priority: body.priority,
      tags: body.tags,
      assignedTo: body.assignedTo,
      sprintId: body.sprintId,
      acceptanceCriteria: body.acceptanceCriteria,
    });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastTaskUpdate(cm, userId, created.id, "created");
    } catch {
      // fire-and-forget
    }

    return c.json({ data: created }, 201);
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// GET /tasks/:id
taskRoutes.get("/tasks/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const db = getDb();
    const found = await getTaskById({ db, taskId: id });
    return c.json({ data: found });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /tasks/:id
taskRoutes.put("/tasks/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const db = getDb();
    const updated = await updateTask({ db, taskId: id, updates: body });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      const fieldChanged = Object.keys(body).join(",");
      broadcastTaskUpdate(cm, userId, id, fieldChanged);
    } catch {
      // fire-and-forget
    }

    return c.json({ data: updated });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// DELETE /tasks/:id
taskRoutes.delete("/tasks/:id", async (c) => {
  try {
    const { id } = c.req.param();
    const db = getDb();
    const deleted = await deleteTask({ db, taskId: id });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastTaskUpdate(cm, userId, id, "deleted");
    } catch {
      // fire-and-forget
    }

    return c.json({ data: deleted });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /tasks/:id/assign
taskRoutes.post("/tasks/:id/assign", async (c) => {
  try {
    const { id } = c.req.param();
    const body = await c.req.json();
    const db = getDb();
    const updated = await assignTask({ db, taskId: id, userId: body.userId });

    try {
      const cm = getChannelManager();
      const userId = c.get("userId");
      broadcastTaskUpdate(cm, userId, id, "assigned");
      if (body.userId && body.userId !== userId) {
        broadcastTaskUpdate(cm, body.userId, id, "assigned");
      }
    } catch {
      // fire-and-forget
    }

    return c.json({ data: updated });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /tasks/:id/retry
taskRoutes.post("/tasks/:id/retry", async (c) => {
  try {
    const { id } = c.req.param();
    const db = getDb();
    const updated = await retryTask({ db, taskId: id });
    return c.json({ data: updated });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { taskRoutes };
