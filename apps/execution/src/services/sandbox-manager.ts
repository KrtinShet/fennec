import { eq, and, inArray, lt, sql } from "drizzle-orm";
import { thread, executionContext } from "@fennec/db";
import type { DB } from "../lib/db";
import type { SandboxProvider, SandboxStatus } from "@fennec/sandbox";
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

  let staleSandboxId: string | null = null;

  const { session, isNew, projectId } = await db.transaction(async (tx: DB) => {
    const [row] = await tx.execute(
      sql`SELECT * FROM thread WHERE id = ${threadId} FOR UPDATE`,
    );
    const threadRow = row as unknown as typeof thread.$inferSelect | undefined;
    if (!threadRow) throw new NotFoundError("Thread", threadId);

    const existingSandboxId = threadRow.sandboxId;
    const _isNew = !existingSandboxId;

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

    await updateSandboxStatus({
      db: tx,
      threadId,
      sandboxStatus: "provisioning",
    });
    onStatusUpdate?.("provisioning", "Starting sandbox...");

    const sandboxEnv = getSandboxEnv({
      ghToken: githubToken,
      userEnvVars,
      agentCredentials,
    });

    const _session = await getOrCreateSandbox({
      provider,
      sandboxId: existingSandboxId ?? undefined,
      envVars: sandboxEnv,
      onStatusUpdate: (update) => {
        onStatusUpdate?.(update.status, update.message);
      },
    });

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

  if (staleSandboxId) {
    try {
      const sandboxProv = await getSandboxProvider(provider);
      await sandboxProv.hibernateById(staleSandboxId);
    } catch {
      // Best-effort
    }
  }

  try {
    if (isNew && repositoryUrl) {
      await updateSandboxStatus({
        db: options.db,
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

      await options.db
        .update(thread)
        .set({ featureBranch: setupResult.branchName })
        .where(eq(thread.id, threadId));
    } else if (repositoryUrl) {
      await updateSandboxStatus({
        db: options.db,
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
    console.error(
      `[sandbox-manager] Setup failed for ${session.sandboxId}, cleaning up container`,
    );
    try {
      const sandboxProvider = await getSandboxProvider(provider);
      await sandboxProvider.hibernateById(session.sandboxId);
    } catch {
      // Best-effort cleanup
    }
    await options.db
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

  await session.runCommand("mkdir -p /home/user/.fennec");

  const apiUrl = process.env.API_URL || "http://localhost:8889/api";
  const mcpConfig = buildMcpConfig({
    token: process.env.DAEMON_SECRET ?? "",
    apiUrl,
    workspaceId: options.workspaceId,
    projectId,
    threadId,
  });
  await session.writeTextFile(
    "/home/user/.fennec/mcp.json",
    JSON.stringify(mcpConfig, null, 2),
  );

  await updateSandboxStatus({
    db: options.db,
    threadId,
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

/** Update sandbox status in DB with optional booting substatus. */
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

/** Get or create a sandbox for an execution context. */
export async function getOrCreateSandboxForExecutionContext(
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

      await updateSandboxStatus({
        db: tx as unknown as DB,
        executionContextId: ecRow.id,
        sandboxStatus: "provisioning",
      });
      onStatusUpdate?.("provisioning", "Starting sandbox...");

      const sandboxEnv = getSandboxEnv({
        ghToken: githubToken,
        userEnvVars,
        agentCredentials,
      });

      const _session = await getOrCreateSandbox({
        provider,
        sandboxId: existingSandboxId ?? undefined,
        envVars: sandboxEnv,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });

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

  if (staleSandboxId) {
    try {
      const sandboxProv = await getSandboxProvider(provider);
      await sandboxProv.hibernateById(staleSandboxId);
    } catch {
      // Best-effort
    }
  }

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
        threadId: ecId,
        ghToken: githubToken,
        onStatusUpdate: (update) => {
          onStatusUpdate?.(update.status, update.message);
        },
      });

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

  await session.runCommand("mkdir -p /home/user/.fennec");

  const apiUrl = process.env.API_URL || "http://localhost:8889/api";
  const mcpConfig = buildMcpConfig({
    token: process.env.DAEMON_SECRET ?? "",
    apiUrl,
    workspaceId,
    projectId: resolvedProjectId,
    threadId: ecId,
  });
  await session.writeTextFile(
    "/home/user/.fennec/mcp.json",
    JSON.stringify(mcpConfig, null, 2),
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

/** Clean up stale sandboxes that have been running too long without activity. */
export async function cleanupStaleSandboxes({
  db,
}: {
  db: DB;
}): Promise<{ cleaned: number }> {
  const staleThreshold = new Date(Date.now() - 60 * 60 * 1000);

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
 * Subscribe to execution_complete and sandbox_status_changed events.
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
