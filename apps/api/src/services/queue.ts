import { eq, and, sql, asc } from "drizzle-orm";
import {
  thread,
  task,
  repository,
  githubPr,
  workspaceMember,
  account,
} from "@fennec/db";
import type { DB } from "../lib/db";
import { defaultUnixSocketPath } from "@fennec/daemon/shared";
import { writeToUnixSocket } from "@fennec/daemon/runtime";
import { getOrCreateSandboxForThread } from "./sandbox-manager";
import { getInstallationToken } from "./github";
import { compileContext } from "./context-compiler";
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
      bucket.tokens = Math.min(RATE_LIMIT_MAX_TOKENS, bucket.tokens + refills);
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

function getDaemonToken(): string {
  const token = process.env.DAEMON_SECRET;
  if (!token) {
    throw new Error(
      "DAEMON_SECRET env var is required for queue processor to dispatch tasks",
    );
  }
  return token;
}

const DEFAULT_CONFIG: QueueProcessorConfig = {
  pollIntervalMs: DEFAULT_POLL_INTERVAL_MS,
  maxConcurrent: DEFAULT_MAX_CONCURRENT,
  daemonToken: "", // resolved lazily via getDaemonToken() at dispatch time
  defaultModel: "sonnet",
  socketPath: process.env.DAEMON_SOCKET_PATH || defaultUnixSocketPath,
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
      // Get distinct workspace IDs that have queued tasks ready for processing
      // (retryAfter is null or in the past)
      const workspaces = await this.db
        .selectDistinct({ workspaceId: task.workspaceId })
        .from(task)
        .where(
          and(
            eq(task.status, "queued"),
            sql`(${task.retryAfter} IS NULL OR ${task.retryAfter} <= NOW())`,
          ),
        );

      for (const { workspaceId } of workspaces) {
        await this.processWorkspace(workspaceId);
      }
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
   * Skips tasks that are waiting for retry (retryAfter > NOW()).
   */
  private async claimTasks(
    workspaceId: string,
    limit: number,
  ): Promise<Array<typeof task.$inferSelect>> {
    // Use raw SQL for SELECT FOR UPDATE SKIP LOCKED (not natively in Drizzle)
    // Only claim tasks whose dependencies are all completed (or have no dependencies)
    const claimed = await this.db.execute(sql`
      UPDATE task
      SET status = 'running', updated_at = NOW()
      WHERE id IN (
        SELECT id FROM task
        WHERE workspace_id = ${workspaceId}
          AND status = 'queued'
          AND (retry_after IS NULL OR retry_after <= NOW())
          AND (
            dependencies IS NULL
            OR dependencies = '[]'::jsonb
            OR NOT EXISTS (
              SELECT 1 FROM task dep
              WHERE dep.id::text IN (SELECT jsonb_array_elements_text(task.dependencies))
                AND dep.status != 'completed'
            )
          )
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

    // Raw SQL returns snake_case columns — normalize to camelCase for Drizzle types
    const rows = (claimed as unknown as Array<Record<string, unknown>>) ?? [];
    return rows.map((r, i) => {
      validateClaimedTaskRow(r, i);
      return {
        id: r.id as string,
        title: r.title as string,
        description: r.description as string | null,
        status: r.status as string,
        priority: r.priority as string,
        threadId: r.thread_id as string | null,
        workspaceId: r.workspace_id as string,
        projectId: r.project_id as string | null,
        sprintId: r.sprint_id as string | null,
        agentModel: r.agent_model as string | null,
        acceptanceCriteria: r.acceptance_criteria as string | null,
        tags: r.tags as unknown,
        dependencies: r.dependencies as unknown,
        retryCount: r.retry_count as number,
        retryAfter: r.retry_after as Date | null,
        errorMessage: r.error_message as string | null,
        failedAt: r.failed_at as Date | null,
        assignedTo: r.assigned_to as string | null,
        costEstimate: r.cost_estimate as string | null,
        actualCost: r.actual_cost as string | null,
        createdAt: r.created_at as Date,
        updatedAt: r.updated_at as Date,
      };
    }) as Array<typeof task.$inferSelect>;
  }

  /** Re-queue a task (set back to queued). */
  private async requeueTask(taskId: string): Promise<void> {
    await this.db
      .update(task)
      .set({ status: "queued" })
      .where(eq(task.id, taskId));
  }

  /**
   * Resolve repository credentials for a thread's project.
   * Returns { repositoryUrl, branch, githubToken } or empty values if unavailable.
   */
  private async resolveRepoCredentials(
    threadRow: typeof thread.$inferSelect,
  ): Promise<{
    repositoryUrl?: string;
    branch?: string;
    githubToken?: string;
  }> {
    const projectId = threadRow.projectId;
    if (!projectId) return {};

    // Get the first repository linked to the project
    const [repo] = await this.db
      .select()
      .from(repository)
      .where(eq(repository.projectId, projectId))
      .limit(1);

    if (!repo) return {};

    const repoFullName = repo.owner ? `${repo.owner}/${repo.name}` : repo.name;

    // Try to find a GitHub installation ID from a PR linked to this repo
    let githubToken: string | undefined;
    const [prRow] = await this.db
      .select({ installationId: githubPr.installationId })
      .from(githubPr)
      .where(eq(githubPr.repoFullName, repoFullName))
      .limit(1);

    if (prRow?.installationId) {
      try {
        const tokenResult = await getInstallationToken(prRow.installationId);
        githubToken = tokenResult.token;
      } catch (err) {
        console.warn(
          `[queue] Failed to get installation token for ${repoFullName}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }

    // Fallback: use workspace member's GitHub OAuth token (prefer owner > admin > member)
    if (!githubToken && threadRow.workspaceId) {
      const [member] = await this.db
        .select({ userId: workspaceMember.userId, role: workspaceMember.role })
        .from(workspaceMember)
        .where(eq(workspaceMember.workspaceId, threadRow.workspaceId))
        .orderBy(
          sql`CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END`,
        )
        .limit(1);

      if (member) {
        const [ghAccount] = await this.db
          .select({ accessToken: account.accessToken })
          .from(account)
          .where(
            and(
              eq(account.userId, member.userId),
              eq(account.providerId, "github"),
            ),
          )
          .limit(1);

        if (ghAccount?.accessToken) {
          githubToken = ghAccount.accessToken;
          console.log(`[queue] Using GitHub OAuth token for ${repoFullName}`);
        }
      }
    }

    return {
      repositoryUrl: repo.url,
      branch: repo.defaultBranch ?? undefined,
      githubToken,
    };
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

    // Atomically try to lock the thread for this task
    const lockResult = await this.db.execute(sql`
      UPDATE thread
      SET locked_by = ${taskRecord.id}, locked_at = NOW()
      WHERE id = ${threadId}
        AND (locked_by IS NULL OR locked_at < NOW() - INTERVAL '24 hours')
      RETURNING id
    `);

    const lockRows =
      (lockResult as unknown as Array<Record<string, unknown>>) ?? [];
    if (lockRows.length === 0) {
      console.log(
        `[queue] Thread ${threadId} is locked, re-queuing task ${taskRecord.id}`,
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

        // Resolve repo credentials from the thread's project
        const { repositoryUrl, branch, githubToken } =
          await this.resolveRepoCredentials(threadRow);

        await getOrCreateSandboxForThread({
          db: this.db,
          threadId,
          workspaceId: taskRecord.workspaceId,
          repositoryUrl,
          branch,
          githubToken,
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

      // Compile context for dynamic system prompt
      const compiledCtx = await compileContext({
        db: this.db,
        workspaceId: taskRecord.workspaceId,
        projectId: threadRow.projectId,
        threadId,
      });

      // Build prompt
      const prompt = buildTaskPrompt(taskRecord);

      // Send to daemon
      await sendToDaemon({
        threadId,
        threadChatId: taskRecord.id,
        prompt,
        token: getDaemonToken(),
        model: taskRecord.agentModel ?? this.config.defaultModel,
        sessionId: threadRow.sessionId,
        socketPath: this.config.socketPath,
        systemPrompt: compiledCtx.systemPrompt,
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
    const retryCount = taskRecord.retryCount ?? 0;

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
    const retryAfter = new Date(Date.now() + delayMs);

    console.log(
      `[queue] Task ${taskRecord.id} retry ${retryCount + 1}/${MAX_RETRIES} after ${delayMs}ms`,
    );

    // Set task back to queued with retry metadata and a future retryAfter timestamp
    await this.db
      .update(task)
      .set({
        status: "queued",
        retryCount: retryCount + 1,
        retryAfter,
        errorMessage: errorMsg,
      })
      .where(eq(task.id, taskRecord.id));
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
        retryCount: 0,
        retryAfter: null,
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

/** Validate that a raw SQL row has all required task fields before casting. */
function validateClaimedTaskRow(
  r: Record<string, unknown>,
  index: number,
): void {
  const required = ["id", "title", "status", "priority", "workspace_id"];
  for (const field of required) {
    if (r[field] === undefined || r[field] === null) {
      throw new Error(
        `[queue] claimTasks: row ${index} missing required field "${field}"`,
      );
    }
  }
}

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

const SOCKET_RETRY_ATTEMPTS = 2;
const SOCKET_RETRY_DELAY_MS = 500;

/** Send a task to the daemon via Unix socket with retry for transient errors. */
async function sendToDaemon({
  threadId,
  threadChatId,
  prompt,
  token,
  model = "sonnet",
  sessionId = null,
  socketPath = defaultUnixSocketPath,
  systemPrompt,
}: {
  threadId: string;
  threadChatId: string;
  prompt: string;
  token: string;
  model?: string;
  sessionId?: string | null;
  socketPath?: string;
  systemPrompt?: string;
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
    systemPrompt,
  });

  let lastError: unknown;
  for (let attempt = 1; attempt <= SOCKET_RETRY_ATTEMPTS; attempt++) {
    try {
      await writeToUnixSocket({
        unixSocketPath: socketPath,
        dataStr: message,
        timeout: 5000,
      });
      return;
    } catch (err) {
      lastError = err;
      if (attempt < SOCKET_RETRY_ATTEMPTS) {
        console.warn(
          `[queue] sendToDaemon socket attempt ${attempt} failed, retrying in ${SOCKET_RETRY_DELAY_MS}ms...`,
        );
        await new Promise((resolve) =>
          setTimeout(resolve, SOCKET_RETRY_DELAY_MS),
        );
      }
    }
  }
  throw lastError;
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
    const msg = err.message;
    return (
      /\b(unauthorized|authentication failed|auth token expired|forbidden)\b/i.test(
        msg,
      ) || /\b(status|http|code|error)\s*:?\s*(401|403)\b/i.test(msg)
    );
  }
  return false;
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
