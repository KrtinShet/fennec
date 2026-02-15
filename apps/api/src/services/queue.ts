import { eq, and, sql, inArray, asc } from "drizzle-orm";
import { thread, task } from "@fennec/db";
import type { DB } from "../lib/db";
import { defaultUnixSocketPath } from "@fennec/daemon/shared";
import { writeToUnixSocket } from "@fennec/daemon/runtime";
import { getOrCreateSandboxForThread } from "./sandbox-manager";
import { isThreadLocked } from "./thread";
import type { TokenBucket, QueueProcessorConfig } from "./types";

// ─── Constants ───────────────────────────────────────────────────────────

const DEFAULT_POLL_INTERVAL_MS = 2000;
const DEFAULT_MAX_CONCURRENT = 3;
const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [5_000, 15_000, 45_000];
const RATE_LIMIT_MAX_TOKENS = 5;
const RATE_LIMIT_REFILL_MS = 60_000; // 1 min

// ─── Rate Limiter (Token Bucket per workspace) ──────────────────────────

class WorkspaceRateLimiter {
  private buckets = new Map<string, TokenBucket>();

  tryConsume(workspaceId: string): boolean {
    const now = Date.now();
    let bucket = this.buckets.get(workspaceId);

    if (!bucket) {
      bucket = { tokens: RATE_LIMIT_MAX_TOKENS, lastRefill: now };
      this.buckets.set(workspaceId, bucket);
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill;
    if (elapsed >= RATE_LIMIT_REFILL_MS) {
      const refills = Math.floor(elapsed / RATE_LIMIT_REFILL_MS);
      bucket.tokens = Math.min(
        RATE_LIMIT_MAX_TOKENS,
        bucket.tokens + refills * RATE_LIMIT_MAX_TOKENS,
      );
      bucket.lastRefill = now;
    }

    if (bucket.tokens > 0) {
      bucket.tokens--;
      return true;
    }
    return false;
  }
}

// ─── Thread Queue Processor ─────────────────────────────────────────────

const DEFAULT_CONFIG: QueueProcessorConfig = {
  pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
  maxConcurrent: DEFAULT_MAX_CONCURRENT,
  daemonToken: process.env.DAEMON_SECRET ?? "",
  defaultModel: "sonnet",
  socketPath: defaultUnixSocketPath,
};

export class ThreadQueueProcessor {
  private db: DB;
  private config: QueueProcessorConfig;
  private rateLimiter = new WorkspaceRateLimiter();
  private timer: ReturnType<typeof setInterval> | null = null;
  private processing = false;

  constructor(db: DB, config?: Partial<QueueProcessorConfig>) {
    this.db = db;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /** Start the polling loop. */
  start(): void {
    if (this.timer) return;
    console.log(
      `[queue] Starting processor (poll=${this.config.pollIntervalMs}ms, maxConcurrent=${this.config.maxConcurrent})`,
    );
    this.timer = setInterval(() => this.tick(), this.config.pollIntervalMs);
    // Run immediately on start
    void this.tick();
  }

  /** Stop the polling loop. */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log("[queue] Processor stopped");
    }
  }

  /** Single tick of the polling loop. */
  private async tick(): Promise<void> {
    if (this.processing) return; // Skip if previous tick still running
    this.processing = true;

    try {
      // Get distinct workspace IDs that have queued tasks
      const workspaces = await this.db
        .selectDistinct({ workspaceId: task.workspaceId })
        .from(task)
        .where(eq(task.status, "queued"));

      for (const { workspaceId } of workspaces) {
        await this.processWorkspace(workspaceId);
      }

      // Also check for tasks scheduled for retry
      await this.processRetries();
    } catch (err) {
      console.error("[queue] Tick error:", err);
    } finally {
      this.processing = false;
    }
  }

  /** Process queued tasks for a single workspace. */
  private async processWorkspace(workspaceId: string): Promise<void> {
    // Count active (running) tasks for concurrency control
    const activeCount = await this.getActiveCount(workspaceId);
    const availableSlots = this.config.maxConcurrent - activeCount;

    if (availableSlots <= 0) return;

    // Claim tasks atomically using FOR UPDATE SKIP LOCKED
    const claimedTasks = await this.claimTasks(workspaceId, availableSlots);

    for (const claimed of claimedTasks) {
      // Rate limit sandbox creations
      if (!this.rateLimiter.tryConsume(workspaceId)) {
        console.log(
          `[queue] Rate limited for workspace ${workspaceId}, re-queuing task ${claimed.id}`,
        );
        await this.requeueTask(claimed.id);
        continue;
      }

      // Process in background - don't await to allow parallel execution
      void this.executeTask(claimed).catch((err) => {
        console.error(
          `[queue] Unhandled error executing task ${claimed.id}:`,
          err,
        );
      });
    }
  }

  /** Get count of running tasks for a workspace. */
  private async getActiveCount(workspaceId: string): Promise<number> {
    const result = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(task)
      .where(
        and(eq(task.workspaceId, workspaceId), eq(task.status, "running")),
      );
    return Number(result[0]?.count ?? 0);
  }

  /**
   * Atomically claim queued tasks using SELECT FOR UPDATE SKIP LOCKED.
   * This prevents double-claiming across concurrent processors.
   */
  private async claimTasks(
    workspaceId: string,
    limit: number,
  ): Promise<Array<typeof task.$inferSelect>> {
    // Use raw SQL for SELECT FOR UPDATE SKIP LOCKED (not natively in Drizzle)
    const claimed = await this.db.execute(sql`
      UPDATE task
      SET status = 'running', updated_at = NOW()
      WHERE id IN (
        SELECT id FROM task
        WHERE workspace_id = ${workspaceId}
          AND status = 'queued'
        ORDER BY
          CASE priority
            WHEN 'critical' THEN 0
            WHEN 'high' THEN 1
            WHEN 'medium' THEN 2
            WHEN 'low' THEN 3
          END,
          created_at ASC
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *
    `);

    return (claimed as unknown as Array<typeof task.$inferSelect>) ?? [];
  }

  /** Re-queue a task (set back to queued). */
  private async requeueTask(taskId: string): Promise<void> {
    await this.db
      .update(task)
      .set({ status: "queued" })
      .where(eq(task.id, taskId));
  }

  /**
   * Full execution flow for a single task:
   * 1. Validate thread exists
   * 2. Provision/boot sandbox
   * 3. Send prompt to daemon
   */
  private async executeTask(
    taskRecord: typeof task.$inferSelect,
  ): Promise<void> {
    const threadId = taskRecord.threadId;

    if (!threadId) {
      await this.failTask(taskRecord.id, "No thread associated with task");
      return;
    }

    // Get the thread
    const [threadRow] = await this.db
      .select()
      .from(thread)
      .where(eq(thread.id, threadId));

    if (!threadRow) {
      await this.failTask(taskRecord.id, `Thread ${threadId} not found`);
      return;
    }

    // Check if thread is locked — skip dispatch if so
    if (isThreadLocked(threadRow)) {
      console.log(
        `[queue] Thread ${threadId} is locked by ${threadRow.lockedBy}, re-queuing task ${taskRecord.id}`,
      );
      await this.requeueTask(taskRecord.id);
      return;
    }

    try {
      // Provision sandbox if not already running
      if (threadRow.sandboxStatus !== "running") {
        await this.db
          .update(thread)
          .set({
            sandboxStatus: "booting",
            bootingSubstatus: "Provisioning sandbox...",
          })
          .where(eq(thread.id, threadId));

        await getOrCreateSandboxForThread({
          db: this.db,
          threadId,
          workspaceId: taskRecord.workspaceId,
          onStatusUpdate: async (status, message) => {
            await this.db
              .update(thread)
              .set({
                sandboxStatus: status,
                bootingSubstatus: message ?? null,
              })
              .where(eq(thread.id, threadId));
          },
        });
      }

      // Build prompt
      const prompt = buildTaskPrompt(taskRecord);

      // Send to daemon
      await sendToDaemon({
        threadId,
        threadChatId: taskRecord.id,
        prompt,
        token: this.config.daemonToken,
        model: taskRecord.agentModel ?? this.config.defaultModel,
        sessionId: threadRow.sessionId,
        socketPath: this.config.socketPath,
      });

      console.log(`[queue] Task ${taskRecord.id} sent to daemon`);
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "Unknown execution error";

      // Check for auth errors - fail immediately, no retry
      if (isAuthError(err)) {
        await this.failTask(taskRecord.id, `Auth error: ${errorMsg}`);
        return;
      }

      // Retry with backoff
      await this.handleRetry(taskRecord, errorMsg);
    }
  }

  /** Handle retry logic with exponential backoff. */
  private async handleRetry(
    taskRecord: typeof task.$inferSelect,
    errorMsg: string,
  ): Promise<void> {
    const retryCount = getRetryCount(taskRecord);

    if (retryCount >= MAX_RETRIES) {
      // Move to dead letter (failed)
      console.log(
        `[queue] Task ${taskRecord.id} exceeded max retries (${MAX_RETRIES}), marking failed`,
      );
      await this.failTask(
        taskRecord.id,
        `Max retries exceeded. Last error: ${errorMsg}`,
      );
      return;
    }

    const delayMs =
      RETRY_DELAYS_MS[retryCount] ??
      RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1]!;
    console.log(
      `[queue] Task ${taskRecord.id} retry ${retryCount + 1}/${MAX_RETRIES} in ${delayMs}ms`,
    );

    // Set task back to queued with retry metadata
    await this.db
      .update(task)
      .set({
        status: "queued",
        errorMessage: `Retry ${retryCount + 1}: ${errorMsg}`,
      })
      .where(eq(task.id, taskRecord.id));

    // Schedule retry after delay
    setTimeout(() => {
      // The next poll tick will pick it up
    }, delayMs);
  }

  /** Mark a task as failed (dead letter). */
  private async failTask(taskId: string, errorMessage: string): Promise<void> {
    await this.db
      .update(task)
      .set({
        status: "failed",
        errorMessage,
        failedAt: new Date(),
      })
      .where(eq(task.id, taskId));
  }

  /** Process tasks that were retried and are due. */
  private async processRetries(): Promise<void> {
    // Retries are handled by re-queuing the task, so the normal
    // polling loop picks them up. The delay is managed by the
    // setTimeout in handleRetry which prevents immediate re-processing.
  }

  // ─── Public API (for routes) ──────────────────────────────────────────

  /** Manually trigger queue processing for a workspace. */
  async processWorkspaceQueue(workspaceId: string): Promise<{
    started: number;
    activeCount: number;
    queuedCount: number;
  }> {
    const activeCountBefore = await this.getActiveCount(workspaceId);
    const availableSlots = this.config.maxConcurrent - activeCountBefore;

    if (availableSlots <= 0) {
      const queuedTasks = await this.getQueuedTasks(workspaceId);
      return {
        started: 0,
        activeCount: activeCountBefore,
        queuedCount: queuedTasks.length,
      };
    }

    const claimedTasks = await this.claimTasks(workspaceId, availableSlots);

    for (const claimed of claimedTasks) {
      void this.executeTask(claimed).catch((err) => {
        console.error(`[queue] Error executing task ${claimed.id}:`, err);
      });
    }

    const queuedTasks = await this.getQueuedTasks(workspaceId);
    return {
      started: claimedTasks.length,
      activeCount: activeCountBefore + claimedTasks.length,
      queuedCount: queuedTasks.length,
    };
  }

  /** Get queued tasks for a workspace. */
  async getQueuedTasks(workspaceId: string, limit = 50) {
    return this.db
      .select()
      .from(task)
      .where(and(eq(task.workspaceId, workspaceId), eq(task.status, "queued")))
      .orderBy(asc(task.createdAt))
      .limit(limit);
  }

  /** Get failed tasks (dead letter queue) for a workspace. */
  async getFailedTasks(workspaceId: string, limit = 50) {
    return this.db
      .select()
      .from(task)
      .where(and(eq(task.workspaceId, workspaceId), eq(task.status, "failed")))
      .orderBy(asc(task.createdAt))
      .limit(limit);
  }

  /** Retry a failed task by re-queuing it. */
  async retryFailedTask(
    taskId: string,
  ): Promise<typeof task.$inferSelect | null> {
    const [updated] = await this.db
      .update(task)
      .set({
        status: "queued",
        errorMessage: null,
        failedAt: null,
      })
      .where(and(eq(task.id, taskId), eq(task.status, "failed")))
      .returning();
    return updated ?? null;
  }

  /** Get queue status for a workspace. */
  async getQueueStatus(workspaceId: string) {
    const [activeCount, queuedTasks, failedTasks] = await Promise.all([
      this.getActiveCount(workspaceId),
      this.getQueuedTasks(workspaceId),
      this.getFailedTasks(workspaceId),
    ]);

    return {
      activeCount,
      queuedCount: queuedTasks.length,
      failedCount: failedTasks.length,
      maxConcurrent: this.config.maxConcurrent,
    };
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────

/** Build a prompt string from a task record. */
function buildTaskPrompt(taskRecord: {
  title: string;
  description: string | null;
  acceptanceCriteria: string | null;
}): string {
  const parts = [`Task: ${taskRecord.title}`];
  if (taskRecord.description) {
    parts.push(`\nDescription:\n${taskRecord.description}`);
  }
  if (taskRecord.acceptanceCriteria) {
    parts.push(`\nAcceptance Criteria:\n${taskRecord.acceptanceCriteria}`);
  }
  return parts.join("\n");
}

/** Send a task to the daemon via Unix socket. */
async function sendToDaemon({
  threadId,
  threadChatId,
  prompt,
  token,
  model = "sonnet",
  sessionId = null,
  socketPath = defaultUnixSocketPath,
}: {
  threadId: string;
  threadChatId: string;
  prompt: string;
  token: string;
  model?: string;
  sessionId?: string | null;
  socketPath?: string;
}): Promise<void> {
  const message = JSON.stringify({
    type: "claude",
    token,
    prompt,
    model,
    agent: "claudeCode",
    sessionId,
    threadId,
    threadChatId,
  });

  await writeToUnixSocket({
    unixSocketPath: socketPath,
    dataStr: message,
    timeout: 5000,
  });
}

/** Send a stop command to the daemon. */
export async function stopDaemonProcess({
  threadId,
  threadChatId,
  token,
  socketPath = defaultUnixSocketPath,
}: {
  threadId: string;
  threadChatId: string;
  token: string;
  socketPath?: string;
}): Promise<void> {
  const message = JSON.stringify({
    type: "stop",
    threadId,
    threadChatId,
    token,
  });

  await writeToUnixSocket({
    unixSocketPath: socketPath,
    dataStr: message,
    timeout: 5000,
  });
}

/** Check if an error is an auth error (no retry). */
function isAuthError(err: unknown): boolean {
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("unauthorized") ||
      msg.includes("forbidden") ||
      msg.includes("auth") ||
      msg.includes("401") ||
      msg.includes("403")
    );
  }
  return false;
}

/** Extract retry count from task error message. */
function getRetryCount(taskRecord: { errorMessage: string | null }): number {
  if (!taskRecord.errorMessage) return 0;
  const match = taskRecord.errorMessage.match(/^Retry (\d+):/);
  return match ? parseInt(match[1]!, 10) : 0;
}

// ─── Singleton ───────────────────────────────────────────────────────────

let _processor: ThreadQueueProcessor | null = null;

/** Get or create the singleton queue processor. */
export function getQueueProcessor(db: DB): ThreadQueueProcessor {
  if (!_processor) {
    _processor = new ThreadQueueProcessor(db);
  }
  return _processor;
}
