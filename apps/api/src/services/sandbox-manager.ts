import { eq, and, inArray, lt, sql } from "drizzle-orm";
import { thread, executionContext } from "@fennec/db";
import type { DB } from "../lib/db";
import type {
  SandboxProvider,
  SandboxStatus,
  ISandboxSession,
} from "@fennec/sandbox";
import { SpanName, SpanAttr } from "@fennec/types";
import { tracer, withSpan } from "../lib/telemetry";
import {
  getOrCreateSandbox,
  hibernateSandbox,
  extendSandboxLife,
  getSandboxEnv,
  setupSandboxOneTime,
  setupSandboxEveryTime,
  getSandboxProvider,
  buildMcpConfig,
} from "@fennec/sandbox";
import { issueToken } from "@fennec/auth";
import { workspace } from "@fennec/db";
import { NotFoundError } from "../lib/errors";
import type {
  GetOrCreateSandboxForThreadOptions,
  GetOrCreateSandboxResult,
  GetOrCreateExecutionContextOptions,
} from "./types";
import { updateExecutionContextStatus } from "./execution-context";
import type { IEventBus } from "@fennec/realtime";

/** @deprecated Use getOrCreateSandboxForExecutionContext instead. Will be removed after migration. */
export async function getOrCreateSandboxForThread(
  options: GetOrCreateSandboxForThreadOptions,
): Promise<GetOrCreateSandboxResult> {
  return tracer.startActiveSpan(SpanName.SANDBOX_PROVISION, async (span) => {
    span.setAttributes({
      [SpanAttr.THREAD_ID]: options.threadId,
      [SpanAttr.WORKSPACE_ID]: options.workspaceId,
      [SpanAttr.SANDBOX_PROVIDER]: options.provider ?? "docker",
    });
    try {
      const result = await _getOrCreateSandboxForThread(options);
      span.setAttribute(SpanAttr.SANDBOX_ID, result.sandboxId);
      span.setStatus({ code: 1 /* OK */ });
      return result;
    } catch (err) {
      span.setStatus({
        code: 2 /* ERROR */,
        message: err instanceof Error ? err.message : String(err),
      });
      span.recordException(err as Error);
      throw err;
    } finally {
      span.end();
    }
  });
}

async function _getOrCreateSandboxForThread(
  options: GetOrCreateSandboxForThreadOptions,
): Promise<GetOrCreateSandboxResult> {
  const {
    db,
    threadId,
    provider = "docker",
    repositoryUrl,
    branch,
    githubToken,
    agentCredentials,
    envVars: userEnvVars,
    onStatusUpdate,
  } = options;

  // Use a transaction with FOR UPDATE to prevent concurrent sandbox creation.
  // Capture stale sandbox ID to hibernate OUTSIDE the transaction to avoid
  // holding a FOR UPDATE lock during a potentially slow network call.
  let staleSandboxId: string | null = null;

  const { session, isNew, projectId } = await db.transaction(async (tx: DB) => {
    // Lock the thread row to prevent race conditions
    const [row] = await tx.execute(
      sql`SELECT * FROM thread WHERE id = ${threadId} FOR UPDATE`,
    );
    const threadRow = row as unknown as typeof thread.$inferSelect | undefined;
    if (!threadRow) throw new NotFoundError("Thread", threadId);

    const existingSandboxId = threadRow.sandboxId;
    const _isNew = !existingSandboxId;

    // If there's an existing sandbox in error/stopped state, mark for cleanup
    if (
      existingSandboxId &&
      threadRow.sandboxStatus &&
      ["error", "stopped"].includes(threadRow.sandboxStatus)
    ) {
      staleSandboxId = existingSandboxId;
      await tx
        .update(thread)
        .set({ sandboxId: null, sandboxProvider: null })
        .where(eq(thread.id, threadId));
    }

    // Update status to provisioning
    await updateSandboxStatus({
      db: tx,
      threadId,
      sandboxStatus: "provisioning",
    });
    onStatusUpdate?.("provisioning", "Starting sandbox...");

    // Build environment
    const sandboxEnv = getSandboxEnv({
      ghToken: githubToken,
      userEnvVars,
      agentCredentials,
    });

    // Get or create the sandbox session
    const _session = await getOrCreateSandbox({
      provider,
      sandboxId: existingSandboxId ?? undefined,
      envVars: sandboxEnv,
      onStatusUpdate: (update) => {
        onStatusUpdate?.(update.status, update.message);
      },
    });

    // Persist sandbox info to thread
    await tx
      .update(thread)
      .set({
        sandboxId: _session.sandboxId,
        sandboxProvider: provider,
        sandboxStatus: "running",
        sessionId: _session.sandboxId,
      })
      .where(eq(thread.id, threadId));

    return {
      session: _session,
      isNew: _isNew,
      projectId: threadRow.projectId ?? undefined,
    };
  });

  // Hibernate stale sandbox outside the transaction (best-effort)
  if (staleSandboxId) {
    try {
      const sandboxProv = await getSandboxProvider(provider);
      await sandboxProv.hibernateById(staleSandboxId);
    } catch {
      // Best-effort — container may already be gone
    }
  }

  // Run setup outside the transaction (long-running network operations)
  try {
    if (isNew && repositoryUrl) {
      await updateSandboxStatus({
        db,
        threadId,
        sandboxStatus: "booting",
        bootingSubstatus: "Cloning repository...",
      });
      const setupResult = await setupSandboxOneTime(session, {
        repoUrl: repositoryUrl,
        branch,
        threadId,
        ghToken: githubToken,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });

      // Persist feature branch name to thread
      await db
        .update(thread)
        .set({ featureBranch: setupResult.branchName })
        .where(eq(thread.id, threadId));
    } else if (repositoryUrl) {
      await updateSandboxStatus({
        db,
        threadId,
        sandboxStatus: "booting",
        bootingSubstatus: "Refreshing credentials...",
      });
      await setupSandboxEveryTime(session, {
        repoUrl: repositoryUrl,
        threadId,
        ghToken: githubToken,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });
    }
  } catch (setupErr) {
    // Setup failed — clean up the container to avoid orphaned containers
    console.error(
      `[sandbox-manager] Setup failed for ${session.sandboxId}, cleaning up container`,
    );
    try {
      const sandboxProvider = await getSandboxProvider(provider);
      await sandboxProvider.hibernateById(session.sandboxId);
    } catch {
      // Best-effort cleanup
    }
    await db
      .update(thread)
      .set({
        sandboxId: null,
        sandboxProvider: null,
        sandboxStatus: "error",
        bootingSubstatus:
          setupErr instanceof Error ? setupErr.message : "Setup failed",
      })
      .where(eq(thread.id, threadId));
    throw setupErr;
  }

  // Ensure .fennec directory exists before writing MCP config
  await session.runCommand("mkdir -p /home/user/.fennec");

  // Issue a scoped daemon token for this execution context
  const [ws] = await db
    .select({ ownerId: workspace.ownerId })
    .from(workspace)
    .where(eq(workspace.id, options.workspaceId));

  const daemonToken = await issueToken(db, {
    userId: ws?.ownerId ?? "system",
    workspaceId: options.workspaceId,
    executionContextId: threadId,
    type: "daemon",
  });

  // Write MCP config for agent to use Fennec tools
  const apiUrl = process.env.API_URL || "http://localhost:8889/api";
  const mcpConfig = buildMcpConfig({
    token: daemonToken.token,
    apiUrl,
    workspaceId: options.workspaceId,
    projectId,
    threadId,
  });
  await session.writeTextFile(
    "/home/user/.fennec/mcp.json",
    JSON.stringify(mcpConfig, null, 2),
  );

  // Pass daemon token as environment variable for the daemon process
  await session.runCommand(
    `echo 'export FENNEC_DAEMON_TOKEN=${daemonToken.token}' >> /home/user/.bashrc`,
  );

  await updateSandboxStatus({ db, threadId, sandboxStatus: "running" });
  onStatusUpdate?.("running", "Sandbox ready");

  return {
    session,
    sandboxId: session.sandboxId,
    sandboxExecEndpoint: session.getExecEndpoint(),
    isNew,
  };
}

/** Update sandbox status in DB with optional booting substatus. Supports both thread and execution context targets. */
export async function updateSandboxStatus({
  db,
  threadId,
  executionContextId,
  sandboxStatus,
  bootingSubstatus,
}: {
  db: DB;
  threadId?: string;
  executionContextId?: string;
  sandboxStatus: SandboxStatus;
  bootingSubstatus?: string;
}): Promise<void> {
  if (executionContextId) {
    await db
      .update(executionContext)
      .set({
        sandboxStatus,
        bootingSubstatus: bootingSubstatus ?? null,
      })
      .where(eq(executionContext.id, executionContextId));
  } else if (threadId) {
    await db
      .update(thread)
      .set({
        sandboxStatus,
        bootingSubstatus: bootingSubstatus ?? null,
      })
      .where(eq(thread.id, threadId));
  }
}

/** Get or create a sandbox for an execution context, tracking state in the DB. */
export async function getOrCreateSandboxForExecutionContext(
  options: GetOrCreateExecutionContextOptions & { db: DB },
): Promise<GetOrCreateSandboxResult> {
  return tracer.startActiveSpan(SpanName.SANDBOX_PROVISION, async (span) => {
    span.setAttributes({
      [SpanAttr.WORKSPACE_ID]: options.workspaceId,
      [SpanAttr.SANDBOX_PROVIDER]: options.provider ?? "docker",
    });
    try {
      const result = await _getOrCreateSandboxForExecutionContext(options);
      span.setAttribute(SpanAttr.SANDBOX_ID, result.sandboxId);
      span.setStatus({ code: 1 /* OK */ });
      return result;
    } catch (err) {
      span.setStatus({
        code: 2 /* ERROR */,
        message: err instanceof Error ? err.message : String(err),
      });
      span.recordException(err as Error);
      throw err;
    } finally {
      span.end();
    }
  });
}

async function _getOrCreateSandboxForExecutionContext(
  options: GetOrCreateExecutionContextOptions & { db: DB },
): Promise<GetOrCreateSandboxResult> {
  const {
    db,
    existingContextId,
    workspaceId,
    projectId,
    provider = "docker",
    repositoryUrl,
    branch,
    githubToken,
    agentCredentials,
    envVars: userEnvVars,
    onStatusUpdate,
  } = options;

  let staleSandboxId: string | null = null;

  const { session, isNew, ecId, resolvedProjectId } = await db.transaction(
    async (tx) => {
      // Get or create the execution context row
      let ecRow: typeof executionContext.$inferSelect;
      if (existingContextId) {
        const [existing] = await tx.execute(
          sql`SELECT * FROM execution_context WHERE id = ${existingContextId} FOR UPDATE`,
        );
        const typed =
          existing as unknown as typeof executionContext.$inferSelect;
        if (!typed)
          throw new NotFoundError("ExecutionContext", existingContextId);
        ecRow = typed;
      } else {
        const [created] = await tx
          .insert(executionContext)
          .values({
            workspaceId,
            projectId: projectId ?? null,
          })
          .returning();
        ecRow = created;
      }

      const existingSandboxId = ecRow.sandboxId;
      const _isNew = !existingSandboxId;

      // If there's an existing sandbox in error/stopped state, mark for cleanup
      if (
        existingSandboxId &&
        ecRow.sandboxStatus &&
        ["error", "stopped"].includes(ecRow.sandboxStatus)
      ) {
        staleSandboxId = existingSandboxId;
        await tx
          .update(executionContext)
          .set({ sandboxId: null, sandboxProvider: null })
          .where(eq(executionContext.id, ecRow.id));
      }

      // Update status to provisioning
      await updateSandboxStatus({
        db: tx as unknown as DB,
        executionContextId: ecRow.id,
        sandboxStatus: "provisioning",
      });
      onStatusUpdate?.("provisioning", "Starting sandbox...");

      // Build environment
      const sandboxEnv = getSandboxEnv({
        ghToken: githubToken,
        userEnvVars,
        agentCredentials,
      });

      // Get or create the sandbox session
      const _session = await getOrCreateSandbox({
        provider,
        sandboxId: existingSandboxId ?? undefined,
        envVars: sandboxEnv,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });

      // Persist sandbox info to execution_context
      await tx
        .update(executionContext)
        .set({
          sandboxId: _session.sandboxId,
          sandboxProvider: provider,
          sandboxStatus: "running",
          sessionId: _session.sandboxId,
        })
        .where(eq(executionContext.id, ecRow.id));

      return {
        session: _session,
        isNew: _isNew,
        ecId: ecRow.id,
        resolvedProjectId: ecRow.projectId ?? undefined,
      };
    },
  );

  // Hibernate stale sandbox outside the transaction (best-effort)
  if (staleSandboxId) {
    try {
      const sandboxProv = await getSandboxProvider(provider);
      await sandboxProv.hibernateById(staleSandboxId);
    } catch {
      // Best-effort — container may already be gone
    }
  }

  // Run setup outside the transaction (long-running network operations)
  try {
    if (isNew && repositoryUrl) {
      await updateSandboxStatus({
        db,
        executionContextId: ecId,
        sandboxStatus: "booting",
        bootingSubstatus: "Cloning repository...",
      });
      const setupResult = await setupSandboxOneTime(session, {
        repoUrl: repositoryUrl,
        branch,
        threadId: ecId, // use ecId as identifier for branch naming
        ghToken: githubToken,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });

      // Persist feature branch name
      await db
        .update(executionContext)
        .set({ featureBranch: setupResult.branchName })
        .where(eq(executionContext.id, ecId));
    } else if (repositoryUrl) {
      await updateSandboxStatus({
        db,
        executionContextId: ecId,
        sandboxStatus: "booting",
        bootingSubstatus: "Refreshing credentials...",
      });
      await setupSandboxEveryTime(session, {
        repoUrl: repositoryUrl,
        threadId: ecId,
        ghToken: githubToken,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });
    }
  } catch (setupErr) {
    console.error(
      `[sandbox-manager] Setup failed for EC ${ecId} (sandbox ${session.sandboxId}), cleaning up container`,
    );
    try {
      const sandboxProvider = await getSandboxProvider(provider);
      await sandboxProvider.hibernateById(session.sandboxId);
    } catch {
      // Best-effort cleanup
    }
    await db
      .update(executionContext)
      .set({
        sandboxId: null,
        sandboxProvider: null,
        sandboxStatus: "error",
        bootingSubstatus:
          setupErr instanceof Error ? setupErr.message : "Setup failed",
      })
      .where(eq(executionContext.id, ecId));
    throw setupErr;
  }

  // Ensure .fennec directory exists before writing MCP config
  await session.runCommand("mkdir -p /home/user/.fennec");

  // Issue a scoped daemon token for this execution context
  const [ws] = await db
    .select({ ownerId: workspace.ownerId })
    .from(workspace)
    .where(eq(workspace.id, workspaceId));

  const daemonToken = await issueToken(db, {
    userId: ws?.ownerId ?? "system",
    workspaceId,
    executionContextId: ecId,
    type: "daemon",
  });

  // Write MCP config for agent to use Fennec tools
  const apiUrl = process.env.API_URL || "http://localhost:8889/api";
  const mcpConfig = buildMcpConfig({
    token: daemonToken.token,
    apiUrl,
    workspaceId,
    projectId: resolvedProjectId,
    threadId: ecId,
  });
  await session.writeTextFile(
    "/home/user/.fennec/mcp.json",
    JSON.stringify(mcpConfig, null, 2),
  );

  // Pass daemon token as environment variable for the daemon process
  await session.runCommand(
    `echo 'export FENNEC_DAEMON_TOKEN=${daemonToken.token}' >> /home/user/.bashrc`,
  );

  await updateSandboxStatus({
    db,
    executionContextId: ecId,
    sandboxStatus: "running",
  });
  onStatusUpdate?.("running", "Sandbox ready");

  return {
    session,
    sandboxId: session.sandboxId,
    sandboxExecEndpoint: session.getExecEndpoint(),
    isNew,
  };
}

/** Hibernate the sandbox for a thread (e.g., on thread completion). */
export async function hibernateThreadSandbox({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  return withSpan(SpanName.SANDBOX_TEARDOWN, async () => {
    const [row] = await db
      .select({
        sandboxId: thread.sandboxId,
        sandboxProvider: thread.sandboxProvider,
      })
      .from(thread)
      .where(eq(thread.id, threadId));

    if (!row?.sandboxId || !row.sandboxProvider) return;

    await hibernateSandbox({
      sandboxProvider: row.sandboxProvider,
      sandboxId: row.sandboxId,
    });

    await updateSandboxStatus({ db, threadId, sandboxStatus: "hibernated" });
  });
}

/** Extend the life of a thread's sandbox. */
export async function extendThreadSandboxLife({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  const [row] = await db
    .select({
      sandboxId: thread.sandboxId,
      sandboxProvider: thread.sandboxProvider,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!row?.sandboxId || !row.sandboxProvider) return;

  await extendSandboxLife({
    sandboxProvider: row.sandboxProvider,
    sandboxId: row.sandboxId,
  });
}

/** Get the current sandbox status for a thread. */
export async function getThreadSandboxStatus({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<{
  sandboxId: string | null;
  sandboxProvider: SandboxProvider | null;
  sandboxStatus: SandboxStatus | null;
  bootingSubstatus: string | null;
  sessionId: string | null;
}> {
  const [row] = await db
    .select({
      sandboxId: thread.sandboxId,
      sandboxProvider: thread.sandboxProvider,
      sandboxStatus: thread.sandboxStatus,
      bootingSubstatus: thread.bootingSubstatus,
      sessionId: thread.sessionId,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!row) throw new NotFoundError("Thread", threadId);
  return row;
}

const SENSITIVE_PATTERNS = [
  "SECRET",
  "KEY",
  "TOKEN",
  "PASSWORD",
  "PRIVATE",
  "CREDENTIAL",
  "AUTH",
  "DATABASE_URL",
  "API_ENDPOINT",
  "S3_BUCKET",
  "REDIS_URL",
];

/** Get filtered environment variables from a thread's running sandbox. */
export async function getThreadSandboxEnv({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<Record<string, string>> {
  const [row] = await db
    .select({
      sandboxId: thread.sandboxId,
      sandboxProvider: thread.sandboxProvider,
      sandboxStatus: thread.sandboxStatus,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!row) throw new NotFoundError("Thread", threadId);
  if (!row.sandboxId || !row.sandboxProvider) {
    throw new NotFoundError("Sandbox", threadId);
  }
  if (row.sandboxStatus !== "running") {
    throw new Error("Sandbox is not running");
  }

  const provider = await getSandboxProvider(row.sandboxProvider);
  const session = await provider.getSandboxOrNull(row.sandboxId);
  if (!session) {
    throw new NotFoundError("Sandbox session", row.sandboxId);
  }

  const result = await session.runCommand("env");
  const env: Record<string, string> = {};

  for (const line of result.stdout.split("\n")) {
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx);
    const value = line.slice(eqIdx + 1);
    const upperKey = key.toUpperCase();
    const isSensitive = SENSITIVE_PATTERNS.some((p) => upperKey.includes(p));
    if (!isSensitive) {
      env[key] = value;
    }
  }

  return env;
}

/**
 * Clean up stale sandboxes that have been running too long without activity.
 *
 * NOTE: We use `updatedAt < threshold` as a heuristic since there is no dedicated
 * `lastActivityAt` column. This works reasonably well because updatedAt is bumped on
 * status changes, message inserts, and other thread mutations — but it can be
 * inaccurate if unrelated column updates (e.g., title edits) refresh updatedAt.
 * A dedicated `sandboxLastActivityAt` timestamp would be more reliable.
 */
export async function cleanupStaleSandboxes({
  db,
}: {
  db: DB;
}): Promise<{ cleaned: number }> {
  const staleThreshold = new Date(Date.now() - 60 * 60 * 1000); // 1 hour

  const staleThreads = await db
    .select({
      id: thread.id,
      sandboxId: thread.sandboxId,
      sandboxProvider: thread.sandboxProvider,
    })
    .from(thread)
    .where(
      and(
        inArray(thread.sandboxStatus, ["running", "paused"]),
        lt(thread.updatedAt, staleThreshold),
      ),
    );

  let cleaned = 0;
  for (const row of staleThreads) {
    if (!row.sandboxId || !row.sandboxProvider) continue;
    try {
      await hibernateSandbox({
        sandboxProvider: row.sandboxProvider,
        sandboxId: row.sandboxId,
      });
      await updateSandboxStatus({
        db,
        threadId: row.id,
        sandboxStatus: "hibernated",
      });
      cleaned++;
    } catch (err) {
      console.error("[sandbox-manager] cleanup failed:", err);
      await updateSandboxStatus({
        db,
        threadId: row.id,
        sandboxStatus: "error",
      });
    }
  }

  return { cleaned };
}

let _cleanupTimer: ReturnType<typeof setInterval> | null = null;

/** Start the periodic stale sandbox cleanup (every 15 minutes). */
export function startCleanupSchedule(db: DB): void {
  if (_cleanupTimer) return;
  const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
  console.log("[sandbox-manager] Starting cleanup schedule (every 15 min)");
  _cleanupTimer = setInterval(async () => {
    try {
      const result = await cleanupStaleSandboxes({ db });
      if (result.cleaned > 0) {
        console.log(
          `[sandbox-manager] Cleaned up ${result.cleaned} stale sandboxes`,
        );
      }
    } catch (err) {
      console.error("[sandbox-manager] Cleanup error:", err);
    }
  }, CLEANUP_INTERVAL_MS);
}

/** Stop the periodic cleanup. */
export function stopCleanupSchedule(): void {
  if (_cleanupTimer) {
    clearInterval(_cleanupTimer);
    _cleanupTimer = null;
    console.log("[sandbox-manager] Cleanup schedule stopped");
  }
}

/**
 * Subscribe to execution_complete and sandbox_status_changed events
 * to update execution_context status in real-time without polling.
 */
export function initSandboxEventListeners(eventBus: IEventBus, db: DB): void {
  eventBus.subscribe("execution_complete", async (event) => {
    const { executionContextId, sandboxStatus } = event.payload;
    try {
      await updateSandboxStatus({
        db,
        executionContextId,
        sandboxStatus: sandboxStatus as SandboxStatus,
      });
      console.log(
        `[sandbox-manager] execution_complete: updated EC ${executionContextId} → ${sandboxStatus}`,
      );
    } catch (err) {
      console.error(
        `[sandbox-manager] Failed to process execution_complete for EC ${executionContextId}:`,
        err,
      );
    }
  });

  eventBus.subscribe("sandbox_status_changed", async (event) => {
    const { executionContextId, sandboxStatus, bootingSubstatus } =
      event.payload;
    try {
      await updateSandboxStatus({
        db,
        executionContextId,
        sandboxStatus: sandboxStatus as SandboxStatus,
        bootingSubstatus,
      });
      console.log(
        `[sandbox-manager] sandbox_status_changed: updated EC ${executionContextId} → ${sandboxStatus}${bootingSubstatus ? ` (${bootingSubstatus})` : ""}`,
      );
    } catch (err) {
      console.error(
        `[sandbox-manager] Failed to process sandbox_status_changed for EC ${executionContextId}:`,
        err,
      );
    }
  });

  console.log(
    "[sandbox-manager] Subscribed to execution_complete and sandbox_status_changed events",
  );
}
