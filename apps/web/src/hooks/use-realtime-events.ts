"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  getMockEventEmitter,
  type MockEvent,
  type MockEventType,
} from "@/api/mock/events";

interface UseRealtimeEventsOptions {
  /** Maximum number of events to keep in history. Defaults to 50. */
  maxHistory?: number;
}

interface UseRealtimeEventsResult {
  /** Full event history (newest first), capped at maxHistory. */
  events: MockEvent[];
  /** The most recently received event, or null if none yet. */
  latestEvent: MockEvent | null;
  /** Clear the event history. */
  clear: () => void;
}

/**
 * Subscribe to mock real-time events by type.
 * Pass a specific event type or "*" to receive all events.
 * Auto-cleans up the subscription on unmount.
 */
export function useRealtimeEvents(
  eventType: MockEventType | "*",
  options?: UseRealtimeEventsOptions,
): UseRealtimeEventsResult {
  const maxHistory = options?.maxHistory ?? 50;
  const [events, setEvents] = useState<MockEvent[]>([]);
  const [latestEvent, setLatestEvent] = useState<MockEvent | null>(null);
  const maxHistoryRef = useRef(maxHistory);

  useEffect(() => {
    maxHistoryRef.current = maxHistory;
  }, [maxHistory]);

  useEffect(() => {
    const emitter = getMockEventEmitter();

    const handler = (event: MockEvent) => {
      setLatestEvent(event);
      setEvents((prev) => {
        const next = [event, ...prev];
        if (next.length > maxHistoryRef.current) {
          return next.slice(0, maxHistoryRef.current);
        }
        return next;
      });
    };

    const unsubscribe = emitter.on(eventType, handler);
    return unsubscribe;
  }, [eventType]);

  const clear = useCallback(() => {
    setEvents([]);
    setLatestEvent(null);
  }, []);

  return { events, latestEvent, clear };
}
