"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useWebSocket } from "@/contexts/websocket-context";
import type { RealtimeEvent, RealtimeEventType } from "@/types/realtime-events";
import type { TaskStatus } from "@/types/task";
import type { ActivityType } from "@/types/activity";
import type { UserEvent } from "@fennec/realtime";

interface UseRealtimeEventsOptions {
  /** Maximum number of events to keep in history. Defaults to 50. */
  maxHistory?: number;
}

interface UseRealtimeEventsResult {
  /** Full event history (newest first), capped at maxHistory. */
  events: RealtimeEvent[];
  /** The most recently received event, or null if none yet. */
  latestEvent: RealtimeEvent | null;
  /** Clear the event history. */
  clear: () => void;
}

/**
 * Subscribe to real-time events by type via user WebSocket channel.
 */
export function useRealtimeEvents(
  eventType: RealtimeEventType | "*",
  options?: UseRealtimeEventsOptions,
): UseRealtimeEventsResult {
  const maxHistory = options?.maxHistory ?? 50;
  const { createUserConnection } = useWebSocket();
  const [events, setEvents] = useState<RealtimeEvent[]>([]);
  const connRef = useRef<ReturnType<typeof createUserConnection> | null>(null);

  useEffect(() => {
    const conn = createUserConnection();
    connRef.current = conn;

    const mapUserEvent = (ue: UserEvent): RealtimeEvent | null => {
      switch (ue.type) {
        case "task_update":
          return {
            type: "task_status_change",
            taskId: ue.taskId,
            from: ((ue.oldValue as string) ?? "pending") as TaskStatus,
            to: ((ue.newValue as string) ?? "pending") as TaskStatus,
            timestamp: ue.timestamp,
          };
        case "notification":
          return {
            type: "activity_event",
            activityType: "system_event" as ActivityType,
            title: ue.title,
            description: ue.message,
            timestamp: ue.timestamp,
          };
        default:
          return null;
      }
    };

    const unsub = conn.subscribe<UserEvent>(
      eventType === "*" ? "*" : eventType,
      (ue) => {
        const mapped = mapUserEvent(ue);
        if (!mapped) return;
        if (eventType !== "*" && mapped.type !== eventType) return;
        setEvents((prev) => [mapped, ...prev].slice(0, maxHistory));
      },
    );

    return () => {
      unsub();
      conn.close();
      connRef.current = null;
    };
  }, [eventType, maxHistory, createUserConnection]);

  const latestEvent = events[0] ?? null;

  const clear = useCallback(() => {
    setEvents([]);
  }, []);

  return { events, latestEvent, clear };
}
