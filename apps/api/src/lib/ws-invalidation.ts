/**
 * WebSocket query invalidation broadcaster.
 *
 * Subscribes to event bus events and broadcasts `query_invalidation`
 * messages to connected WebSocket clients so the frontend can
 * invalidate the right TanStack Query keys without polling.
 */

import type {
  IEventBus,
  ChannelManager,
  ChannelId,
  QueryInvalidationUserEvent,
} from "@fennec/realtime";
import { eq } from "drizzle-orm";
import { thread, workspaceMember, conversationExecution } from "@fennec/db";
import type { DB } from "./db";

// ─── Helpers ────────────────────────────────────────────────

function makeInvalidationEvent(
  queryKeys: string[][],
): QueryInvalidationUserEvent {
  return {
    type: "query_invalidation",
    queryKeys,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Broadcast query invalidation to a user's WebSocket channel.
 */
function broadcastInvalidation(
  channelManager: ChannelManager,
  userId: string,
  queryKeys: string[][],
): void {
  if (queryKeys.length === 0) return;
  try {
    channelManager.broadcast(
      `user:${userId}` as ChannelId,
      makeInvalidationEvent(queryKeys),
    );
  } catch {
    // fire-and-forget — never block callers
  }
}

/**
 * Look up the workspace owner/members for a thread and broadcast
 * invalidation to all connected workspace members.
 */
async function broadcastToThreadOwners(
  db: DB,
  channelManager: ChannelManager,
  threadId: string,
  queryKeys: string[][],
): Promise<void> {
  const [row] = await db
    .select({ workspaceId: thread.workspaceId })
    .from(thread)
    .where(eq(thread.id, threadId))
    .limit(1);

  if (!row?.workspaceId) return;

  const members = await db
    .select({ userId: workspaceMember.userId })
    .from(workspaceMember)
    .where(eq(workspaceMember.workspaceId, row.workspaceId));

  for (const member of members) {
    broadcastInvalidation(channelManager, member.userId, queryKeys);
  }
}

/**
 * Look up workspace members for a given workspaceId and broadcast.
 */
async function broadcastToWorkspace(
  db: DB,
  channelManager: ChannelManager,
  workspaceId: string,
  queryKeys: string[][],
): Promise<void> {
  const members = await db
    .select({ userId: workspaceMember.userId })
    .from(workspaceMember)
    .where(eq(workspaceMember.workspaceId, workspaceId));

  for (const member of members) {
    broadcastInvalidation(channelManager, member.userId, queryKeys);
  }
}

/**
 * Look up the conversationId for an execution context.
 */
async function getConversationForExecCtx(
  db: DB,
  executionContextId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ conversationId: conversationExecution.conversationId })
    .from(conversationExecution)
    .where(eq(conversationExecution.executionContextId, executionContextId))
    .limit(1);

  return row?.conversationId ?? null;
}

// ─── Init ───────────────────────────────────────────────────

/**
 * Wire up event bus subscriptions that broadcast query invalidation
 * events to connected WebSocket clients.
 *
 * Call once at server startup after both event bus and realtime handler
 * are initialized.
 */
export function initWsInvalidation(
  eventBus: IEventBus,
  channelManager: ChannelManager,
  db: DB,
): void {
  // turn_completed -> invalidate thread + messages
  eventBus.subscribe("turn_completed", async (event) => {
    const { conversationId } = event.payload;
    await broadcastToThreadOwners(db, channelManager, conversationId, [
      ["thread", conversationId],
      ["conversation", conversationId],
      ["messages", conversationId],
      ["conversation-messages", conversationId],
    ]);
  });

  // daemon_message -> invalidate messages
  eventBus.subscribe("daemon_message", async (event) => {
    const { conversationId } = event.payload;
    await broadcastToThreadOwners(db, channelManager, conversationId, [
      ["messages", conversationId],
      ["conversation-messages", conversationId],
    ]);
  });

  // task_status_changed -> invalidate tasks + specific task
  eventBus.subscribe("task_status_changed", async (event) => {
    const { taskId, workspaceId } = event.payload;
    await broadcastToWorkspace(db, channelManager, workspaceId, [
      ["tasks"],
      ["task", taskId],
    ]);
  });

  // execution_complete -> invalidate execution contexts
  eventBus.subscribe("execution_complete", async (event) => {
    const { executionContextId } = event.payload;
    const conversationId = await getConversationForExecCtx(
      db,
      executionContextId,
    );
    if (conversationId) {
      await broadcastToThreadOwners(db, channelManager, conversationId, [
        ["execution-contexts", conversationId],
        ["execution-context", executionContextId],
      ]);
    }
  });

  // sandbox_status_changed -> invalidate execution contexts
  eventBus.subscribe("sandbox_status_changed", async (event) => {
    const { executionContextId } = event.payload;
    const conversationId = await getConversationForExecCtx(
      db,
      executionContextId,
    );
    if (conversationId) {
      await broadcastToThreadOwners(db, channelManager, conversationId, [
        ["execution-contexts", conversationId],
        ["execution-context", executionContextId],
      ]);
    }
  });

  console.log("[ws-invalidation] Event bus -> WebSocket invalidation wired");
}
