import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { importTasks, type ImportTaskStore } from "../import/index.js";
import type { TaskExecutor } from "../executor/task-executor.js";

const createTaskSchema = z.object({
  projectId: z.string().min(1, "projectId is required"),
  title: z.string().min(1, "title is required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  groupId: z.string().optional(),
  agentPlugin: z.string().optional(),
  runtimePlugin: z.string().optional(),
  workspacePlugin: z.string().optional(),
});

const updateTaskSchema = z.object({
  status: z.enum(["open", "assigned", "in_progress", "review", "done", "closed"]).optional(),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  acceptanceCriteria: z.string().optional(),
  agentPlugin: z.string().optional(),
  runtimePlugin: z.string().optional(),
  workspacePlugin: z.string().optional(),
});

export interface TaskStoreRoutes {
  listTasks(filter?: { projectId?: string; status?: string; priority?: string }): Promise<unknown[]>;
  getTask(id: string): Promise<unknown | null>;
  createTask(data: Record<string, unknown>): Promise<unknown>;
  updateTask(id: string, data: Record<string, unknown>): Promise<unknown | null>;
}

export interface AgentSessionStoreRoutes {
  listSessionsByTask(taskId: string): Promise<unknown[]>;
  listMessages(sessionId: string): Promise<unknown[]>;
}

export interface DependencyStoreRoutes {
  getDependencies(taskId: string): Promise<{ dependsOn: unknown[]; blockedBy: unknown[] }>;
  listAllEdges(projectId: string): Promise<{ taskId: string; dependsOnTaskId: string }[]>;
  createDependency(taskId: string, dependsOnTaskId: string): Promise<{ id: number; taskId: string; dependsOnTaskId: string }>;
  removeDependency(depId: number): Promise<boolean>;
}

function hasImportSupport(store: TaskStoreRoutes): store is TaskStoreRoutes & ImportTaskStore {
  return "addDependency" in store && typeof (store as Record<string, unknown>)["addDependency"] === "function";
}

function hasDependencySupport(store: TaskStoreRoutes): store is TaskStoreRoutes & DependencyStoreRoutes {
  return "getDependencies" in store && typeof (store as Record<string, unknown>)["getDependencies"] === "function";
}

export function taskRoutes(store: TaskStoreRoutes, taskExecutor?: TaskExecutor, agentSessionStore?: AgentSessionStoreRoutes): Hono {
  const app = new Hono();

  const VALID_STATUSES = ["open", "assigned", "in_progress", "review", "done", "closed"];

  const VALID_PRIORITIES = ["low", "medium", "high"];

  app.get("/api/tasks", async (c) => {
    const projectId = c.req.query("projectId");
    const status = c.req.query("status");
    const priority = c.req.query("priority");
    if (status && !VALID_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status '${status}'. Valid: ${VALID_STATUSES.join(", ")}` }, 400);
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return c.json({ error: `Invalid priority '${priority}'. Valid: ${VALID_PRIORITIES.join(", ")}` }, 400);
    }
    const tasks = await store.listTasks({ projectId, status, priority });
    return c.json(tasks);
  });

  // Bulk edges route — must be before :id to avoid matching "edges" as a UUID
  if (hasDependencySupport(store)) {
    app.get("/api/tasks/edges", async (c) => {
      const projectId = c.req.query("projectId");
      if (!projectId) {
        return c.json({ error: "projectId query parameter is required" }, 400);
      }
      const edges = await (store as DependencyStoreRoutes & TaskStoreRoutes).listAllEdges(projectId);
      return c.json(edges);
    });
  }

  app.get("/api/tasks/:id", async (c) => {
    const task = await store.getTask(c.req.param("id"));
    if (!task) {
      return c.json({ error: "Task not found" }, 404);
    }
    return c.json(task);
  });

  app.post("/api/tasks", async (c) => {
    const body = await c.req.json();
    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const task = await store.createTask(parsed.data);
    return c.json(task, 201);
  });

  app.patch("/api/tasks/:id", async (c) => {
    const body = await c.req.json();
    const parsed = updateTaskSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid request body" }, 400);
    }
    const task = await store.updateTask(c.req.param("id"), parsed.data);
    if (!task) {
      return c.json({ error: "Task not found" }, 404);
    }
    return c.json(task);
  });

  // Task execution endpoints — fire-and-forget with streaming
  if (taskExecutor) {
    // POST /api/tasks/:id/execute — trigger task execution (non-blocking)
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

      // Fire-and-forget — execution continues in background
      void taskExecutor.execute(taskId).catch(() => {
        // Errors are emitted as task.failed events and on the per-task emitter
      });

      // Return immediately with status/stream URLs
      return c.json({
        taskId,
        status: "queued",
        statusUrl: `/api/tasks/${taskId}/execute/status`,
        streamUrl: `/api/tasks/${taskId}/execute/stream`,
      }, 202);
    });

    // DELETE /api/tasks/:id/execute — cancel execution
    app.delete("/api/tasks/:id/execute", async (c) => {
      const taskId = c.req.param("id");
      const execStatus = taskExecutor.getStatus(taskId);
      if (!execStatus) {
        // No active execution — check if the task already finished
        const task = await store.getTask(taskId) as { status?: string } | null;
        if (task?.status === "failed") {
          return c.json({ message: "Execution already failed", status: "failed" }, 200);
        }
        if (task?.status === "done") {
          return c.json({ message: "Execution already completed", status: "done" }, 200);
        }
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

    // GET /api/tasks/:id/execute/status — poll execution status
    app.get("/api/tasks/:id/execute/status", (c) => {
      const taskId = c.req.param("id");
      const status = taskExecutor.getStatus(taskId);
      if (!status) {
        return c.json({ error: "No active execution for this task" }, 404);
      }
      return c.json({
        taskId: status.taskId,
        stage: status.stage,
        startedAt: status.startedAt,
        attempt: status.attempt,
        handle: status.handle,
      });
    });

    // GET /api/tasks/:id/execute/stream — SSE stream of agent output
    app.get("/api/tasks/:id/execute/stream", async (c) => {
      const taskId = c.req.param("id");
      const status = taskExecutor.getStatus(taskId);
      if (!status) {
        return c.json({ error: "No active execution for this task" }, 404);
      }

      const maybeEmitter = taskExecutor.getEmitter(taskId);
      if (!maybeEmitter) {
        return c.json({ error: "No event emitter for this execution" }, 404);
      }
      // Local const narrowed past the null check for use in closures
      const emitter = maybeEmitter;

      return streamSSE(c, async (stream) => {
        let closed = false;

        // Send current status
        void stream.writeSSE({
          event: "stage",
          data: JSON.stringify({ stage: status.stage, attempt: status.attempt }),
        });

        await new Promise<void>((resolve) => {
          const onOutput = (msg: unknown) => {
            if (closed) return;
            void stream.writeSSE({
              event: "agent_output",
              data: JSON.stringify(msg),
            });
          };

          const onStage = (stage: string) => {
            if (closed) return;
            void stream.writeSSE({
              event: "stage",
              data: JSON.stringify({ stage }),
            });
          };

          const onDone = (result: unknown) => {
            if (closed) return;
            closed = true;
            void stream.writeSSE({
              event: "done",
              data: JSON.stringify(result),
            });
            cleanup();
            resolve();
          };

          const onError = (error: unknown) => {
            if (closed) return;
            closed = true;
            void stream.writeSSE({
              event: "error",
              data: JSON.stringify(error),
            });
            cleanup();
            resolve();
          };

          function cleanup() {
            emitter.off("output", onOutput);
            emitter.off("stage", onStage);
            emitter.off("done", onDone);
            emitter.off("fail", onError);
          }

          emitter.on("output", onOutput);
          emitter.on("stage", onStage);
          emitter.on("done", onDone);
          emitter.on("fail", onError);

          stream.onAbort(() => {
            closed = true;
            cleanup();
            resolve();
          });
        });
      });
    });

    // POST /api/tasks/:id/execute/send — send message to running agent
    app.post("/api/tasks/:id/execute/send", async (c) => {
      const taskId = c.req.param("id");
      const execStatus = taskExecutor.getStatus(taskId);
      if (!execStatus?.handle) {
        return c.json({ error: "No active agent for this task" }, 404);
      }

      const body = await c.req.json<{ message?: string }>();
      if (!body.message || typeof body.message !== "string") {
        return c.json({ error: "message is required" }, 400);
      }

      try {
        await taskExecutor.sendToAgent(taskId, body.message);
        return c.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return c.json({ error: message }, 500);
      }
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

  // Dependency routes — available when store supports dependency operations
  if (hasDependencySupport(store)) {
    const depStore = store;

    app.get("/api/tasks/:id/dependencies", async (c) => {
      const taskId = c.req.param("id");
      const task = await depStore.getTask(taskId);
      if (!task) {
        return c.json({ error: "Task not found" }, 404);
      }
      const deps = await depStore.getDependencies(taskId);
      return c.json(deps);
    });

    app.post("/api/tasks/:id/dependencies", async (c) => {
      const taskId = c.req.param("id");
      const task = await depStore.getTask(taskId);
      if (!task) {
        return c.json({ error: "Task not found" }, 404);
      }

      const body = await c.req.json<{ dependsOnTaskId?: string }>();
      if (!body.dependsOnTaskId || typeof body.dependsOnTaskId !== "string") {
        return c.json({ error: "dependsOnTaskId is required" }, 400);
      }

      if (body.dependsOnTaskId === taskId) {
        return c.json({ error: "A task cannot depend on itself" }, 400);
      }

      const depTask = await depStore.getTask(body.dependsOnTaskId);
      if (!depTask) {
        return c.json({ error: "Dependency target task not found" }, 404);
      }

      const dep = await depStore.createDependency(taskId, body.dependsOnTaskId);
      return c.json(dep, 201);
    });

    app.delete("/api/tasks/:id/dependencies/:depId", async (c) => {
      const taskId = c.req.param("id");
      const task = await depStore.getTask(taskId);
      if (!task) {
        return c.json({ error: "Task not found" }, 404);
      }

      const depId = parseInt(c.req.param("depId"), 10);
      if (isNaN(depId)) {
        return c.json({ error: "Invalid dependency ID" }, 400);
      }

      const removed = await depStore.removeDependency(depId);
      if (!removed) {
        return c.json({ error: "Dependency not found" }, 404);
      }
      return c.json({ deleted: true });
    });
  }

  // Agent session history routes — available when agent session store is provided
  if (agentSessionStore) {
    const sessStore = agentSessionStore;

    app.get("/api/tasks/:id/sessions", async (c) => {
      const taskId = c.req.param("id");
      const task = await store.getTask(taskId);
      if (!task) {
        return c.json({ error: "Task not found" }, 404);
      }
      const sessions = await sessStore.listSessionsByTask(taskId);
      return c.json(sessions);
    });

    app.get("/api/tasks/:id/sessions/:sid/messages", async (c) => {
      const sessionId = c.req.param("sid");
      const messages = await sessStore.listMessages(sessionId);
      return c.json(messages);
    });
  }

  return app;
}
