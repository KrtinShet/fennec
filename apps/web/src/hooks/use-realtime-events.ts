"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWebSocket } from "@/contexts/websocket-context";
import {
  handleThreadUpdateCache,
  handleTaskUpdateCache,
  handleSprintUpdateCache,
} from "@/lib/cache-invalidation-map";
import type {
  ThreadUpdateEvent,
  TaskUpdateEvent,
  UserEvent,
} from "@fennec/realtime";

/**
 * Pure dispatch hook: subscribes to user-level WebSocket events and
 * routes them to targeted React Query cache operations.
 *
 * Maintains NO local useState — all state lives in the React Query cache.
 * Mount once at app level (already handled by WebSocketProvider for core events).
 * This hook is available for components that need additional event-driven side effects.
 */
export function useRealtimeEvents(
  eventType: string | "*",
  onEvent?: (event: UserEvent) => void,
): void {
  const { subscribeUser } = useWebSocket();
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsub = subscribeUser<UserEvent>(eventType, (event) => {
      // Dispatch cache invalidation based on event type
      switch (event.type) {
        case "thread_update":
          handleThreadUpdateCache(queryClient, event as ThreadUpdateEvent);
          break;
        case "task_update":
          handleTaskUpdateCache(queryClient, event as TaskUpdateEvent);
          break;
        case "sprint_update":
          handleSprintUpdateCache(queryClient);
          break;
        // notification and query_invalidation are handled by WebSocketProvider
      }

      // Forward to optional callback for component-specific side effects
      onEvent?.(event);
    });

    return unsub;
  }, [eventType, subscribeUser, queryClient, onEvent]);
}
