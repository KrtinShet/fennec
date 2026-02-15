"use client";

import { useState, useCallback } from "react";
import type { RealtimeEvent, RealtimeEventType } from "@/types/realtime-events";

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
 * Subscribe to real-time events by type.
 * TODO: Connect to real WebSocket channel for live events.
 */
export function useRealtimeEvents(
  _eventType: RealtimeEventType | "*",
  _options?: UseRealtimeEventsOptions,
): UseRealtimeEventsResult {
  const [events] = useState<RealtimeEvent[]>([]);
  const [latestEvent] = useState<RealtimeEvent | null>(null);

  const clear = useCallback(() => {}, []);

  return { events, latestEvent, clear };
}
