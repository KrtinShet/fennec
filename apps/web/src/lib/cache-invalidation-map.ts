/**
 * Event-to-cache invalidation map for WebSocket real-time updates.
 *
 * Defines how each WebSocket event type maps to React Query cache operations.
 * Two strategies:
 *   - `setQueryData`: Direct cache write for streaming/incremental updates (low latency)
 *   - `invalidateQueries`: Trigger refetch for completion events (ensures consistency)
 *
 * ── User-channel events (broadcast to user:${userId}) ──────────
 *
 * | Event Type         | Strategy           | Target Query Keys                        |
 * | ------------------ | ------------------ | ---------------------------------------- |
 * | thread_update      | invalidateQueries  | threads.all(), threads.detail(threadId)  |
 * | task_update        | invalidateQueries  | tasks.all(), tasks.detail(taskId)         |
 * | sprint_update      | invalidateQueries  | sprints.all()                            |
 * | notification       | (no cache op)      | Used for toast/UI notifications only     |
 * | query_invalidation | invalidateQueries  | Server-specified queryKeys               |
 *
 * ── Thread-channel events (broadcast to thread:${threadId}) ────
 *
 * | Event Type         | Strategy           | Target Query Keys                        |
 * | ------------------ | ------------------ | ---------------------------------------- |
 * | agent_output       | setQueryData       | messages.list(threadId) — append message |
 * | status_change      | invalidateQueries  | threads.detail(threadId)                 |
 * | turn_complete      | invalidateQueries  | messages.list(threadId)                  |
 * | message_queued     | invalidateQueries  | messages.list(threadId)                  |
 *
 * Notes:
 * - Thread-channel events are handled per-thread by components that subscribe
 *   to a specific thread connection (e.g., thread chat view).
 * - User-channel events are handled globally in WebSocketProvider.
 * - No polling (refetchInterval) is used; all cache freshness is event-driven.
 */

import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/query-keys";
import type {
  ThreadUpdateEvent,
  TaskUpdateEvent,
  SprintUpdateEvent,
  StatusChangeEvent,
  TurnCompleteEvent,
  MessageQueuedEvent,
} from "@fennec/realtime";

// ─── User-channel handlers ──────────────────────────────────

export function handleThreadUpdateCache(
  queryClient: QueryClient,
  event: ThreadUpdateEvent,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.threads.detail(event.threadId),
  });
  queryClient.invalidateQueries({ queryKey: queryKeys.threads.all() });
}

export function handleTaskUpdateCache(
  queryClient: QueryClient,
  event: TaskUpdateEvent,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.tasks.detail(event.taskId),
  });
  queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() });
}

export function handleSprintUpdateCache(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: queryKeys.sprints.all() });
}

// ─── Thread-channel handlers ────────────────────────────────

export function handleStatusChangeCache(
  queryClient: QueryClient,
  threadId: string,
  _event: StatusChangeEvent,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.threads.detail(threadId),
  });
}

export function handleTurnCompleteCache(
  queryClient: QueryClient,
  threadId: string,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.messages.list(threadId),
  });
  queryClient.invalidateQueries({
    queryKey: queryKeys.threads.detail(threadId),
  });
}

export function handleMessageQueuedCache(
  queryClient: QueryClient,
  threadId: string,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.messages.list(threadId),
  });
}
