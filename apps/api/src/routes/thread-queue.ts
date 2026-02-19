import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { task } from "@fennec/db";
import type { AuthEnv } from "../middleware/auth";
import { requirePermission } from "../middleware/workspace-permission";
import { getDb } from "../lib/db";
import { requireWorkspaceMember } from "../lib/workspace-auth";
import { handleError } from "../middleware/error-handler";
import { getQueueProcessor, stopDaemonProcess } from "../services/queue";

// Validate DAEMON_SECRET is set at module load time (server startup)
const daemonSecret = process.env.DAEMON_SECRET;
if (!daemonSecret || daemonSecret.trim() === "") {
  console.warn(
    "[thread-queue] WARNING: DAEMON_SECRET environment variable is not set or empty. Daemon authentication will fail.",
  );
}

const threadQueueRoutes = new Hono<AuthEnv>();

/**
 * POST /thread-queue/process/:workspaceId
 * Manually trigger queue processing for a workspace.
 */
threadQueueRoutes.post(
  "/thread-queue/process/:workspaceId",
  requirePermission("workspace:write"),
  async (c) => {
    try {
      const db = getDb();
      const workspaceId = c.get("workspace")!.id;
      const processor = getQueueProcessor(db);
      const result = await processor.processWorkspaceQueue(workspaceId);
      return c.json({ data: result });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

/**
 * GET /thread-queue/status/:workspaceId
 * Get queue status: active, queued, failed counts and concurrency limit.
 */
threadQueueRoutes.get(
  "/thread-queue/status/:workspaceId",
  requirePermission("workspace:read"),
  async (c) => {
    try {
      const db = getDb();
      const workspaceId = c.get("workspace")!.id;
      const processor = getQueueProcessor(db);
      const status = await processor.getQueueStatus(workspaceId);
      return c.json({ data: status });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

/**
 * GET /thread-queue/failed/:workspaceId
 * Get failed tasks (dead letter queue) for a workspace.
 */
threadQueueRoutes.get(
  "/thread-queue/failed/:workspaceId",
  requirePermission("workspace:read"),
  async (c) => {
    try {
      const db = getDb();
      const workspaceId = c.get("workspace")!.id;
      const processor = getQueueProcessor(db);
      const failed = await processor.getFailedTasks(workspaceId);
      return c.json({ data: failed });
    } catch (err) {
      return handleError(err as Error, c);
    }
  },
);

/**
 * POST /thread-queue/retry/:taskId
 * Retry a failed task by re-queuing it.
 */
threadQueueRoutes.post("/thread-queue/retry/:taskId", async (c) => {
  try {
    const db = getDb();
    const { taskId } = c.req.param();
    const userId = c.get("userId");

    // Verify user is a member of the task's workspace before retrying
    const [taskRow] = await db
      .select({ workspaceId: task.workspaceId })
      .from(task)
      .where(eq(task.id, taskId))
      .limit(1);
    if (!taskRow) {
      return c.json(
        { error: { code: "NOT_FOUND", message: "Task not found" } },
        404,
      );
    }
    await requireWorkspaceMember(db, userId, taskRow.workspaceId);

    const processor = getQueueProcessor(db);
    const retried = await processor.retryFailedTask(taskId);

    if (!retried) {
      return c.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Task not found or not in failed state",
          },
        },
        404,
      );
    }

    return c.json({ data: retried });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

/**
 * POST /thread-queue/stop
 * Stop a running agent process for a thread.
 */
threadQueueRoutes.post("/thread-queue/stop", async (c) => {
  try {
    const body = await c.req.json();
    const { threadId, threadChatId } = body;

    if (!threadId || !threadChatId) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "threadId and threadChatId required",
          },
        },
        400,
      );
    }

    const daemonToken = process.env.DAEMON_SECRET ?? "";
    await stopDaemonProcess({
      threadId,
      threadChatId,
      token: daemonToken,
    });

    return c.json({ data: { stopped: true } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { threadQueueRoutes };
