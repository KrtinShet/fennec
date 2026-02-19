import { eq, and, asc, desc, inArray, sql } from "drizzle-orm";
import { thread, threadMessage, threadTurn, repository } from "@fennec/db";
import type { DB } from "../lib/db";
import { getChannelManager } from "../lib/realtime";
import {
  broadcastStatusChange,
  broadcastMessageQueued,
} from "@fennec/realtime";
import { getSandboxProvider } from "@fennec/sandbox";
import { resolveRepoCredentials } from "../lib/resolve-repo-credentials";
import { checkpointThread } from "./git-checkpoint";
import { ConflictError } from "../lib/errors";
import { defaultUnixSocketPath } from "@fennec/daemon/shared";
import { writeToUnixSocket } from "@fennec/daemon/runtime";
import { getEventBus } from "../lib/event-bus";

type ThreadStatus =
  | "active"
  | "working"
  | "awaiting_input"
  | "complete"
  | "archived"
  | "locked";

/**
 * Transition a thread to a new status with logging and WebSocket broadcast.
 */
export async function transitionThreadStatus({
  db,
  threadId,
  toStatus,
  fromStatus,
}: {
  db: DB;
  threadId: string;
  toStatus: ThreadStatus;
  fromStatus?: ThreadStatus;
}): Promise<void> {
  await db
    .update(thread)
    .set({ status: toStatus })
    .where(eq(thread.id, threadId));

  console.log(
    `[thread-status] Thread ${threadId}: ${fromStatus ?? "?"} -> ${toStatus}`,
  );

  try {
    const channelManager = getChannelManager();
    broadcastStatusChange(
      channelManager,
      threadId,
      fromStatus ?? "active",
      toStatus,
    );
  } catch {
    // Non-fatal: WebSocket may not be initialized
  }
}

/**
 * Called when an agent turn completes (result/stop/error event).
 * Checks for queued messages — if any, dispatches the oldest;
 * otherwise transitions to awaiting_input.
 */
export async function onAgentTurnComplete({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  // Fire-and-forget checkpoint: commit + push agent changes
  void (async () => {
    try {
      const [threadRow] = await db
        .select()
        .from(thread)
        .where(eq(thread.id, threadId));
      if (
        !threadRow?.featureBranch ||
        !threadRow.sandboxId ||
        !threadRow.sandboxProvider
      )
        return;

      const provider = await getSandboxProvider(threadRow.sandboxProvider);
      const sandbox = await provider.getSandboxOrNull(threadRow.sandboxId);
      if (!sandbox) return;

      const creds = await resolveRepoCredentials(db, threadRow);
      const baseBranch = creds.branch ?? "main";

      // Resolve repo owner/name and installationId for PR creation
      let repoOwner: string | undefined;
      let repoName: string | undefined;
      let installationId: number | undefined;
      if (threadRow.projectId) {
        const [repo] = await db
          .select()
          .from(repository)
          .where(eq(repository.projectId, threadRow.projectId))
          .limit(1);
        if (repo) {
          repoOwner = repo.owner ?? undefined;
          repoName = repo.name;
        }
        const repoFullName = repoOwner ? `${repoOwner}/${repoName}` : repoName;
        if (repoFullName) {
          const { githubPr } = await import("@fennec/db");
          const [prRow] = await db
            .select({ installationId: githubPr.installationId })
            .from(githubPr)
            .where(eq(githubPr.repoFullName, repoFullName))
            .limit(1);
          installationId = prRow?.installationId ?? undefined;
        }
      }

      await checkpointThread({
        db,
        threadId,
        sandbox,
        branchName: threadRow.featureBranch,
        baseBranch,
        installationId,
        repoOwner,
        repoName,
        token: creds.githubToken,
      });
    } catch (err) {
      console.error("[thread-status] checkpoint error:", err);
    }
  })();

  // Check for queued messages (messages with metadata.queued = true)
  const queued = await db
    .select()
    .from(threadMessage)
    .where(
      and(
        eq(threadMessage.threadId, threadId),
        eq(threadMessage.role, "user"),
        sql`(${threadMessage.metadata}->>'queued')::boolean = true`,
      ),
    )
    .orderBy(asc(threadMessage.createdAt))
    .limit(10);

  if (queued.length > 0) {
    // Dispatch the oldest queued message
    const oldest = queued[0]!;

    // Mark as no longer queued
    await db
      .update(threadMessage)
      .set({
        metadata: {
          ...(oldest.metadata as Record<string, unknown>),
          queued: false,
          dispatched: true,
        },
      })
      .where(eq(threadMessage.id, oldest.id));

    // Look up thread agent settings to inherit permissionMode and model
    const [threadSettings] = await db
      .select({ agentModel: thread.agentModel })
      .from(thread)
      .where(eq(thread.id, threadId));

    // Create a turn for it, inheriting model from thread settings
    const [turn] = await db
      .insert(threadTurn)
      .values({
        threadId,
        promptMessageId: oldest.id,
        status: "pending",
        permissionMode: "full",
        model: threadSettings?.agentModel ?? "sonnet",
      })
      .returning();

    console.log(
      `[thread-status] Thread ${threadId}: dispatching queued message ${oldest.id}, turn ${turn?.id}`,
    );

    // Publish turn_created event to event bus — drives event-driven dispatch
    if (turn?.id) {
      const [threadRow3] = await db
        .select({ workspaceId: thread.workspaceId })
        .from(thread)
        .where(eq(thread.id, threadId));
      if (threadRow3?.workspaceId) {
        void getEventBus()
          .publish({
            type: "turn_created",
            payload: {
              turnId: turn.id,
              conversationId: threadId,
              workspaceId: threadRow3.workspaceId,
              publishedAt: Date.now(),
            },
          })
          .catch((err) => {
            console.error("[thread-status] Event bus publish error:", err);
          });
      }
    }

    // Keep status as working — the turn processor will pick up the pending turn
    return;
  }

  // No queued messages — transition to awaiting_input
  await transitionThreadStatus({
    db,
    threadId,
    toStatus: "awaiting_input",
    fromStatus: "working",
  });
}

/**
 * Handle a user sending a message to a thread.
 * If thread is working, queue the message. Otherwise dispatch immediately.
 */
export async function handleUserMessage({
  db,
  threadId,
  content,
  metadata,
  userId,
}: {
  db: DB;
  threadId: string;
  content: string;
  metadata?: Record<string, unknown>;
  userId?: string;
}): Promise<{
  message: typeof threadMessage.$inferSelect;
  turnId: string | null;
  queued: boolean;
}> {
  const [threadRow] = await db
    .select({
      status: thread.status,
      sessionId: thread.sessionId,
      lockedBy: thread.lockedBy,
      lockType: thread.lockType,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!threadRow) {
    throw new Error(`Thread ${threadId} not found`);
  }

  // Check lock status
  if (threadRow.lockedBy && threadRow.lockedBy !== userId) {
    throw new ConflictError(
      `Thread is locked by another ${threadRow.lockType === "local" ? "CLI session" : "user"}`,
    );
  }

  const status = threadRow.status as ThreadStatus;

  // Prevent sending to completed threads
  if (status === "complete") {
    throw new Error("Cannot send messages to a completed thread");
  }

  const isWorking = status === "working";

  // Insert the message
  const [message] = await db
    .insert(threadMessage)
    .values({
      threadId,
      role: "user",
      content,
      metadata: {
        ...metadata,
        ...(isWorking ? { queued: true } : {}),
      },
    })
    .returning();

  // Update thread preview
  await db
    .update(thread)
    .set({
      messageCount: sql`${thread.messageCount} + 1`,
      lastMessagePreview: content.slice(0, 200),
    })
    .where(eq(thread.id, threadId));

  if (isWorking) {
    console.log(
      `[thread-status] Thread ${threadId}: message queued (agent is working)`,
    );

    // Broadcast message_queued event via WebSocket
    try {
      const channelManager = getChannelManager();
      broadcastMessageQueued(channelManager, threadId, message!.id, content);
    } catch {
      // Non-fatal: WebSocket may not be initialized
    }

    return { message: message!, turnId: null, queued: true };
  }

  // Dispatch immediately — create a turn, inheriting model from thread settings
  const [threadAgentSettings] = await db
    .select({ agentModel: thread.agentModel })
    .from(thread)
    .where(eq(thread.id, threadId));

  const [turn] = await db
    .insert(threadTurn)
    .values({
      threadId,
      promptMessageId: message!.id,
      status: "pending",
      permissionMode: "full",
      model: threadAgentSettings?.agentModel ?? "sonnet",
    })
    .returning();

  // Transition to working
  await transitionThreadStatus({
    db,
    threadId,
    toStatus: "working",
    fromStatus: status,
  });

  // Publish turn_created event to event bus — drives event-driven dispatch
  if (turn?.id) {
    const [threadRow2] = await db
      .select({ workspaceId: thread.workspaceId })
      .from(thread)
      .where(eq(thread.id, threadId));
    if (threadRow2?.workspaceId) {
      void getEventBus()
        .publish({
          type: "turn_created",
          payload: {
            turnId: turn.id,
            conversationId: threadId,
            workspaceId: threadRow2.workspaceId,
            publishedAt: Date.now(),
          },
        })
        .catch((err) => {
          console.error("[thread-status] Event bus publish error:", err);
        });
    }
  }

  console.log(
    `[thread-status] Thread ${threadId}: message dispatched, turn ${turn?.id}`,
  );

  return { message: message!, turnId: turn?.id ?? null, queued: false };
}

/**
 * Find the most recent pending/processing turn for a thread.
 * The daemon indexes processes by turn ID (threadChatId), not thread ID.
 */
async function findActiveTurnId(
  db: DB,
  threadId: string,
): Promise<string | null> {
  const [activeTurn] = await db
    .select({ id: threadTurn.id })
    .from(threadTurn)
    .where(
      and(
        eq(threadTurn.threadId, threadId),
        inArray(threadTurn.status, ["pending", "processing"]),
      ),
    )
    .orderBy(desc(threadTurn.createdAt))
    .limit(1);

  return activeTurn?.id ?? null;
}

/**
 * Stop a working thread's agent process and transition to awaiting_input.
 * Preserves session ID so the user can resume with --resume.
 */
export async function stopThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<{ status: "stopping" | "not_working" }> {
  const [threadRow] = await db
    .select({
      status: thread.status,
      sandboxStatus: thread.sandboxStatus,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!threadRow) {
    throw new Error(`Thread ${threadId} not found`);
  }

  if (threadRow.status !== "working") {
    return { status: "not_working" };
  }

  // Find the active turn ID — daemon indexes processes by turn ID, not thread ID
  const activeTurnId = await findActiveTurnId(db, threadId);
  const threadChatId = activeTurnId ?? threadId;

  // Send stop signal to daemon
  try {
    const daemonToken = process.env.DAEMON_SECRET;
    if (!daemonToken) {
      console.warn(
        "[thread-status] DAEMON_SECRET not set — stop signal will be unauthenticated",
      );
    }
    await writeToUnixSocket({
      unixSocketPath: defaultUnixSocketPath,
      dataStr: JSON.stringify({
        type: "stop",
        threadId,
        threadChatId,
        token: daemonToken ?? "",
      }),
      timeout: 5000,
    });
  } catch {
    // Non-fatal — daemon may handle stop via other means
  }

  // Transition to awaiting_input (session preserved for --resume)
  await transitionThreadStatus({
    db,
    threadId,
    toStatus: "awaiting_input",
    fromStatus: "working",
  });

  console.log(
    `[thread-status] Thread ${threadId}: stop requested (turn ${threadChatId}), transitioning to awaiting_input`,
  );

  return { status: "stopping" };
}

/**
 * Explicitly complete a thread (user action).
 */
export async function completeThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  const [threadRow] = await db
    .select({
      status: thread.status,
      sandboxStatus: thread.sandboxStatus,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!threadRow) {
    throw new Error(`Thread ${threadId} not found`);
  }

  // Stop any running agent
  if (threadRow.sandboxStatus === "running") {
    const activeTurnId = await findActiveTurnId(db, threadId);
    const threadChatId = activeTurnId ?? threadId;

    try {
      const daemonToken = process.env.DAEMON_SECRET;
      if (!daemonToken) {
        console.warn(
          "[thread-status] DAEMON_SECRET not set — stop signal will be unauthenticated",
        );
      }
      await writeToUnixSocket({
        unixSocketPath: defaultUnixSocketPath,
        dataStr: JSON.stringify({
          type: "stop",
          threadId,
          threadChatId,
          token: daemonToken ?? "",
        }),
        timeout: 5000,
      });
    } catch {
      // Non-fatal
    }
  }

  await transitionThreadStatus({
    db,
    threadId,
    toStatus: "complete",
    fromStatus: threadRow.status as ThreadStatus,
  });
}

/**
 * Reopen a completed thread.
 */
export async function reopenThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}): Promise<void> {
  await transitionThreadStatus({
    db,
    threadId,
    toStatus: "awaiting_input",
    fromStatus: "complete",
  });
}
