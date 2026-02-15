"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useWebSocket } from "@/contexts/websocket-context";
import type { UserEvent } from "@fennec/realtime";

// ─── Types ──────────────────────────────────────────────────────────────────

export type LiveTaskPhase = "starting" | "running" | "completed" | "failed";

export interface LiveTaskEntry {
  /** Unique ID for this stream entry. */
  id: string;
  /** The underlying task ID. */
  taskId: string;
  /** Agent performing the task. */
  agentName: string;
  /** Current phase of the task lifecycle. */
  phase: LiveTaskPhase;
  /** Current status text (changes over time to simulate streaming). */
  statusText: string;
  /** Timestamp when this entry was created. */
  createdAt: string;
  /** Timestamp of the last update. */
  updatedAt: string;
}

interface UseLiveTaskStreamOptions {
  /** Maximum number of entries to keep. Defaults to 20. */
  maxEntries?: number;
  /** Whether the stream is enabled. Defaults to true. */
  enabled?: boolean;
}

interface UseLiveTaskStreamResult {
  /** Current live task entries (newest first). */
  entries: LiveTaskEntry[];
  /** Clear all entries. */
  clear: () => void;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function mapStatusToPhase(status: string | undefined): LiveTaskPhase {
  switch (status) {
    case "queued":
    case "booting":
      return "starting";
    case "working":
    case "running":
      return "running";
    case "completed":
      return "completed";
    case "failed":
    case "error":
      return "failed";
    default:
      return "running";
  }
}

// ─── Hook ───────────────────────────────────────────────────────────────────

/**
 * Hook for the dashboard's live task stream.
 * Subscribes to task_update events via the user WebSocket channel.
 */
export function useLiveTaskStream(
  options?: UseLiveTaskStreamOptions,
): UseLiveTaskStreamResult {
  const maxEntries = options?.maxEntries ?? 20;
  const enabled = options?.enabled ?? true;
  const { createUserConnection } = useWebSocket();
  const [entries, setEntries] = useState<LiveTaskEntry[]>([]);
  const connRef = useRef<ReturnType<typeof createUserConnection> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const conn = createUserConnection();
    connRef.current = conn;

    const unsub = conn.subscribe<UserEvent>("task_update", (event) => {
      if (event.type !== "task_update") return;

      const now = new Date().toISOString();
      const entry: LiveTaskEntry = {
        id: `live_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        taskId: event.taskId,
        agentName: event.taskTitle ?? "Agent",
        phase: mapStatusToPhase(event.newValue as string),
        statusText: `${event.fieldChanged}: ${String(event.newValue)}`,
        createdAt: event.timestamp,
        updatedAt: now,
      };

      setEntries((prev) => [entry, ...prev].slice(0, maxEntries));
    });

    return () => {
      unsub();
      conn.close();
      connRef.current = null;
    };
  }, [enabled, maxEntries, createUserConnection]);

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  return { entries, clear };
}
