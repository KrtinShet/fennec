import { and, eq, gte, sql } from "drizzle-orm";
import {
  thread,
  threadMessage,
  threadTurn,
  conversationExecution,
  executionContext,
} from "@fennec/db";
import type { DB } from "../lib/db";
import type { DaemonEventAPIBody } from "@fennec/daemon/shared";
import {
  toThreadMessageInsert,
  protocolEventToThreadMessageInsert,
} from "./daemon-event.utils";
import { createHash } from "crypto";
import { insertCostEvent } from "./cost";
import { getEventBus } from "../lib/event-bus";

type SandboxStatus =
  | "provisioning"
  | "booting"
  | "running"
  | "paused"
  | "hibernated"
  | "stopped"
  | "error";

const TERMINAL_STATUSES: SandboxStatus[] = ["stopped", "error"];
const WORKING_STATUSES: SandboxStatus[] = ["running", "booting"];

/**
 * Check if a sandbox status transition is valid.
 * Prevents stale events from moving terminal states back to working states.
 */
function isValidSandboxTransition(
  current: SandboxStatus | null,
  next: SandboxStatus,
): boolean {
  if (!current) return true;
  if (TERMINAL_STATUSES.includes(current) && WORKING_STATUSES.includes(next)) {
    return false;
  }
  return true;
}

/**
 * Generate a dedup key from threadId + threadChatId + role + content.
 * Including threadChatId prevents deduplication across different turns —
 * the same content in different turns should not be treated as a duplicate.
 */
function generateDedupKey(
  threadId: string,
  threadChatId: string,
  role: string,
  content: string,
): string {
  return createHash("sha256")
    .update(`${threadId}:${threadChatId}:${role}:${content}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Process a batch of daemon event messages:
 * 1. Insert messages into thread_message table (with deduplication)
 * 2. Update thread status based on terminal events
 * 3. Capture session_id from result events
 */
export async function handleDaemonEvent({
  db,
  body,
}: {
  db: DB;
  body: DaemonEventAPIBody;
}): Promise<{ success: boolean; insertedCount: number }> {
  const { messages, threadId, threadChatId, messageId } = body;

  // Parse messages into DB inserts and add dedupKeys.
  // Support both legacy ClaudeMessage format (from daemon) and
  // ExecutionEvent format (from gateway result-delivery).
  const inserts = messages
    .map((msg) => {
      // Try legacy format first, then gateway ExecutionEvent format
      const legacy = toThreadMessageInsert(threadId, msg as any);
      if (legacy) return legacy;
      // Gateway sends ExecutionEvent objects with type: "text_delta", "tool_use", etc.
      const protocol = protocolEventToThreadMessageInsert(threadId, msg as any);
      if (!legacy && !protocol) {
        console.log(
          `[daemon-event] No insert for message type="${(msg as any).type}" subtype="${(msg as any).subtype}"`,
        );
      }
      return protocol;
    })
    .filter(
      (
        v,
      ): v is {
        threadId: string;
        role: "user" | "assistant" | "system";
        content: string;
        metadata: Record<string, unknown>;
      } => v !== null && v.content != null && v.content !== "",
    )
    .map((insert) => ({
      ...insert,
      metadata: {
        ...insert.metadata,
        dedupKey: generateDedupKey(
          insert.threadId,
          threadChatId,
          insert.role,
          insert.content,
        ),
        ...(messageId ? { messageId } : {}),
      },
    }));

  console.log(
    `[daemon-event] ${messages.length} messages -> ${inserts.length} inserts for thread ${threadId}`,
  );

  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  // Extract session_id and terminal state from messages
  let sessionId: string | null = null;
  let isTerminal = false;
  let isError = false;
  let errorMessage: string | null = null;

  // Messages may be legacy ClaudeMessage or gateway ExecutionEvent — use broad type
  for (const message of messages as Array<Record<string, unknown>>) {
    // Capture session_id from assistant/user messages (these are persisted by Claude)
    if (
      !sessionId &&
      (message.type === "assistant" || message.type === "user")
    ) {
      if (message.session_id) {
        sessionId = message.session_id as string;
      }
    }
    // Gateway result events carry session_id from Claude CLI
    if (!sessionId && message.type === "result" && message.session_id) {
      sessionId = message.session_id as string;
    }

    // Detect terminal events — legacy format
    if (
      message.type === "result" ||
      message.type === "custom-stop" ||
      message.type === "custom-error"
    ) {
      isTerminal = true;
    }
    // Detect terminal events — gateway ExecutionEvent format
    if (message.type === "turn_complete") {
      isTerminal = true;
      if (message.isError) {
        isError = true;
        errorMessage =
          (message.result as string) ?? "Agent finished with error";
      }
    }
    if (message.type === "custom-error") {
      isError = true;
      errorMessage =
        (message.error_info as string) ?? "Agent encountered an error";
    }
    // Gateway error events (spawn failures, etc.)
    if (message.type === "error" && message.errorCode) {
      isTerminal = true;
      isError = true;
      errorMessage = (message.errorMessage as string) ?? "Agent error";
    }
    if (message.type === "result" && message.is_error) {
      isError = true;
      errorMessage =
        "error" in message
          ? (message.error as string)
          : "result" in message
            ? (message.result as string)
            : "Agent finished with error";
    }
  }

  // Deduplication: filter out inserts whose dedupKey already exists in recent messages
  let filteredInserts = inserts;
  if (inserts.length > 0) {
    const twoMinutesAgo = new Date(Date.now() - 120_000);
    const recentMessages = await db
      .select({ metadata: threadMessage.metadata })
      .from(threadMessage)
      .where(
        and(
          eq(threadMessage.threadId, threadId),
          gte(threadMessage.createdAt, twoMinutesAgo),
        ),
      );

    const existingDedupKeys = new Set(
      recentMessages
        .map((m) => {
          const meta = m.metadata as Record<string, unknown> | null;
          return meta?.dedupKey as string | undefined;
        })
        .filter(Boolean),
    );

    if (existingDedupKeys.size > 0) {
      filteredInserts = inserts.filter(
        (insert) => !existingDedupKeys.has(insert.metadata.dedupKey as string),
      );
    }
  }

  // Atomic transaction: batch insert messages + read thread + update thread + update turn
  // Returns execCtxId for post-transaction event publishing
  const execCtxId = await db.transaction(async (tx) => {
    // Batch insert messages
    if (filteredInserts.length > 0) {
      await tx.insert(threadMessage).values(filteredInserts);
    }

    // Fetch current thread state for status transition validation
    const [currentThread] = await tx
      .select({ sandboxStatus: thread.sandboxStatus })
      .from(thread)
      .where(eq(thread.id, threadId));

    const currentSandboxStatus =
      currentThread?.sandboxStatus as SandboxStatus | null;

    // Try to look up execution_context for this thread via conversation_execution junction.
    // During migration, threadId maps 1:1 to conversationId.
    const [ecJunction] = await tx
      .select({ executionContext: executionContext })
      .from(conversationExecution)
      .innerJoin(
        executionContext,
        eq(conversationExecution.executionContextId, executionContext.id),
      )
      .where(
        and(
          eq(conversationExecution.conversationId, threadId),
          eq(conversationExecution.role, "primary"),
        ),
      );

    const execCtx = ecJunction?.executionContext ?? null;
    const execCtxSandboxStatus = execCtx?.sandboxStatus as SandboxStatus | null;

    // Determine which sandbox status to use for transition validation
    const effectiveSandboxStatus = execCtxSandboxStatus ?? currentSandboxStatus;

    // Update thread: increment message count, update preview, set status
    // (backward compat — thread still tracks messageCount and lastMessagePreview)
    const lastInsert = filteredInserts[filteredInserts.length - 1];
    const threadUpdates: Record<string, unknown> = {};
    const ecUpdates: Record<string, unknown> = {};

    if (filteredInserts.length > 0 && lastInsert) {
      threadUpdates.messageCount = sql`${thread.messageCount} + ${filteredInserts.length}`;
      threadUpdates.lastMessagePreview = lastInsert.content.slice(0, 200);
    }

    // Persist sessionId for --resume on subsequent messages
    // Only persist on successful terminal events — stale session IDs from
    // failed runs cause claude --resume to error immediately.
    if (sessionId && isTerminal && !isError) {
      // Persist to both execution_context and thread for backward compat
      threadUpdates.sessionId = sessionId;
      if (execCtx) {
        ecUpdates.sessionId = sessionId;
      }
      console.log(`[daemon-event] Captured sessionId for thread ${threadId}`);
    }

    // On terminal events, update sandboxStatus
    if (isTerminal) {
      console.log(
        `[daemon-event] Terminal event for thread ${threadId}: ${isError ? "error" : "complete"}`,
      );

      // Don't set status here — onAgentTurnComplete handles the state machine

      // Only set sandboxStatus on error — on success the sandbox stays running
      // so the next turn can reuse it without re-provisioning.
      if (isError) {
        const nextSandboxStatus: SandboxStatus = "error";
        if (
          isValidSandboxTransition(effectiveSandboxStatus, nextSandboxStatus)
        ) {
          // Prefer updating execution_context if it exists
          if (execCtx) {
            ecUpdates.sandboxStatus = nextSandboxStatus;
            if (errorMessage) {
              ecUpdates.bootingSubstatus = errorMessage;
            }
          }
          // Always update thread for backward compat
          threadUpdates.sandboxStatus = nextSandboxStatus;
          if (errorMessage) {
            threadUpdates.bootingSubstatus = errorMessage;
          }
        } else {
          console.log(
            `[daemon-event] Skipping invalid transition for thread ${threadId}: ${effectiveSandboxStatus} -> ${nextSandboxStatus}`,
          );
        }
      }
    }

    if (Object.keys(threadUpdates).length > 0) {
      await tx.update(thread).set(threadUpdates).where(eq(thread.id, threadId));
    }

    // Update execution_context if we have updates
    if (execCtx && Object.keys(ecUpdates).length > 0) {
      await tx
        .update(executionContext)
        .set(ecUpdates)
        .where(eq(executionContext.id, execCtx.id));
    }

    // Mark turn as completed/failed on terminal events
    // Only attempt update when threadChatId is a valid UUID — non-UUID values
    // (e.g. task execution IDs) would cause a Postgres type error.
    if (isTerminal && UUID_RE.test(threadChatId)) {
      const turnStatus = isError ? "failed" : "completed";
      await tx
        .update(threadTurn)
        .set({
          status: turnStatus,
          ...(isError && errorMessage
            ? { errorMessage, failedAt: new Date() }
            : {}),
        })
        .where(eq(threadTurn.id, threadChatId));
      console.log(`[daemon-event] Turn ${threadChatId} marked ${turnStatus}`);
    }

    return execCtx?.id ?? null;
  });

  // Publish daemon_message event (fire-and-forget)
  if (filteredInserts.length > 0) {
    const lastMsg = filteredInserts[filteredInserts.length - 1]!;
    void getEventBus()
      .publish({
        type: "daemon_message",
        payload: {
          conversationId: threadId,
          role: lastMsg.role,
          content: lastMsg.content.slice(0, 500),
        },
      })
      .catch((err) => {
        console.error("[daemon-event] Event bus publish error:", err);
      });
  }

  // Run thread status machine OUTSIDE the transaction — it may do further writes
  if (isTerminal) {
    try {
      const { onAgentTurnComplete } = await import("./thread-status");
      await onAgentTurnComplete({ db, threadId });
    } catch (err) {
      console.error("[daemon-event] onAgentTurnComplete error:", err);
    }

    // Publish execution_complete event (fire-and-forget)
    if (execCtxId) {
      const completeSandboxStatus = isError ? "error" : "hibernated";
      void getEventBus()
        .publish({
          type: "execution_complete",
          payload: {
            executionContextId: execCtxId,
            sandboxStatus: completeSandboxStatus,
          },
        })
        .catch((err) => {
          console.error(
            "[daemon-event] execution_complete publish error:",
            err,
          );
        });

      // Publish sandbox_status_changed so clients get real-time status updates
      void getEventBus()
        .publish({
          type: "sandbox_status_changed",
          payload: {
            executionContextId: execCtxId,
            sandboxStatus: completeSandboxStatus,
            ...(isError && errorMessage
              ? { bootingSubstatus: errorMessage }
              : {}),
          },
        })
        .catch((err) => {
          console.error(
            "[daemon-event] sandbox_status_changed publish error:",
            err,
          );
        });
    }

    // Deliver response to Telegram (fire-and-forget)
    import("./telegram-response")
      .then(({ deliverTelegramResponse }) =>
        deliverTelegramResponse({ db, threadId }).catch((err) =>
          console.error("[daemon-event] Telegram delivery error:", err),
        ),
      )
      .catch((err) =>
        console.error(
          "[daemon-event] Failed to import telegram-response:",
          err,
        ),
      );

    // Cascade: unblock dependent tasks or handle failure.
    // Only cascade when threadChatId is NOT a UUID (turn ID) — task IDs are
    // non-UUID strings coming from the queue processor. Turn-based execution
    // (from TurnProcessor) uses UUID threadChatIds which are turn IDs,
    // not task IDs, so cascading would fail or be a no-op.
    if (!UUID_RE.test(threadChatId)) {
      try {
        const { cascadeFromCompletedTask, handleFailedTask } =
          await import("./task-cascade");
        if (!isError) {
          const result = await cascadeFromCompletedTask({
            db,
            taskId: threadChatId,
          });
          if (result.unblocked.length > 0) {
            console.log(
              `[daemon-event] Cascade unblocked ${result.unblocked.length} task(s): ${result.unblocked.join(", ")}`,
            );
          }
        } else {
          await handleFailedTask({
            db,
            taskId: threadChatId,
            errorMessage: errorMessage ?? "Unknown error",
          });
        }
      } catch (err) {
        console.error("[daemon-event] cascade error:", err);
      }
    }
  }

  // Insert cost event from result messages (fire-and-forget)
  try {
    for (const message of messages) {
      if (message.type === "result" && "total_cost_usd" in message) {
        const costUsd = message.total_cost_usd ?? 0;
        if (costUsd > 0) {
          // Look up thread's workspace and project
          const [threadRow] = await db
            .select({
              workspaceId: thread.workspaceId,
              projectId: thread.projectId,
            })
            .from(thread)
            .where(eq(thread.id, threadId));

          if (threadRow?.workspaceId && threadRow?.projectId) {
            await insertCostEvent({
              db,
              data: {
                workspaceId: threadRow.workspaceId,
                projectId: threadRow.projectId,
                threadId,
                type: "worker",
                amountUsd: costUsd,
                metadata: {
                  duration_ms: message.duration_ms,
                  num_turns: message.num_turns,
                  subtype: message.subtype,
                },
              },
            });
            console.log(
              `[daemon-event] Recorded cost event: $${costUsd.toFixed(4)} for thread ${threadId}`,
            );
          }
        }
      }
    }
  } catch (err) {
    console.error("[daemon-event] Failed to record cost event:", err);
  }

  return {
    success: true,
    insertedCount: filteredInserts.length,
    ...(sessionId ? { sessionId } : {}),
  };
}
