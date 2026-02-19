/**
 * Client-side query invalidation handler for WebSocket push events.
 *
 * When the server sends a `query_invalidation` message over WebSocket,
 * this module invalidates the corresponding TanStack Query cache entries
 * so the UI re-fetches only what changed — no polling needed.
 */

import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/query-keys";

// ─── Types ──────────────────────────────────────────────────

export interface QueryInvalidationMessage {
  type: "query_invalidation";
  queryKeys: string[][];
  timestamp: string;
}

// ─── Debounce ───────────────────────────────────────────────

const DEBOUNCE_MS = 50;
const recentKeys = new Map<string, number>();

function keyToString(queryKey: string[]): string {
  return queryKey.join(":");
}

function shouldInvalidate(queryKey: string[]): boolean {
  const key = keyToString(queryKey);
  const now = Date.now();
  const last = recentKeys.get(key);
  if (last && now - last < DEBOUNCE_MS) return false;
  recentKeys.set(key, now);
  return true;
}

// Periodic cleanup to prevent unbounded Map growth
if (typeof window !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, timestamp] of recentKeys.entries()) {
      if (now - timestamp > 10_000) {
        recentKeys.delete(key);
      }
    }
  }, 30_000);
}

// ─── Handlers ───────────────────────────────────────────────

/**
 * Handle a `query_invalidation` WebSocket message by invalidating
 * the specified query keys in the TanStack Query cache.
 */
export function handleQueryInvalidation(
  queryClient: QueryClient,
  message: QueryInvalidationMessage,
): void {
  for (const queryKey of message.queryKeys) {
    if (shouldInvalidate(queryKey)) {
      queryClient.invalidateQueries({ queryKey });
    }
  }
}

/**
 * Convenience helper: invalidate both thread and messages queries
 * for a given conversation/thread ID.
 */
export function invalidateConversation(
  queryClient: QueryClient,
  conversationId: string,
): void {
  queryClient.invalidateQueries({
    queryKey: queryKeys.threads.detail(conversationId),
  });
  queryClient.invalidateQueries({
    queryKey: queryKeys.conversations.detail(conversationId),
  });
  queryClient.invalidateQueries({
    queryKey: queryKeys.messages.list(conversationId),
  });
  queryClient.invalidateQueries({
    queryKey: queryKeys.conversations.messages(conversationId),
  });
}
