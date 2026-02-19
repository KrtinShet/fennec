"use client";

import { useState, useCallback, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useWebSocket } from "@/contexts/websocket-context";
import { queryKeys } from "@/api/query-keys";
import type { Task } from "@/types/task";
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

/** Map WebSocket status values to Task status values. */
function mapToTaskStatus(status: string): Task["status"] | undefined {
  switch (status) {
    case "queued":
      return "queued";
    case "booting":
    case "working":
    case "running":
      return "running";
    case "completed":
      return "done";
    case "failed":
    case "error":
      return "failed";
    default:
      return undefined;
  }
}

// ─── Hook ───────────────────────────────────────────────────────────────────

/**
 * Hook for the dashboard's live task stream.
 * Subscribes to task_update events via the user WebSocket channel.
 * Also writes task status updates directly into the React Query cache
 * so that all task list consumers stay in sync without local state.
 */
export function useLiveTaskStream(
  options?: UseLiveTaskStreamOptions,
): UseLiveTaskStreamResult {
  const maxEntries = options?.maxEntries ?? 20;
  const enabled = options?.enabled ?? true;
  const { subscribeUser } = useWebSocket();
  const queryClient = useQueryClient();
  const [entries, setEntries] = useState<LiveTaskEntry[]>([]);

  useEffect(() => {
    if (!enabled) return;

    const unsub = subscribeUser<UserEvent>("task_update", (event) => {
      if (event.type !== "task_update") return;

      // ── Update dashboard stream entries ──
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

      // ── Write status changes into React Query cache ──
      if (event.fieldChanged === "status") {
        const newStatus = mapToTaskStatus(event.newValue as string);
        if (!newStatus) return;

        // Update all task list caches that contain this task
        queryClient.setQueriesData<Task[]>(
          { queryKey: queryKeys.tasks.all() },
          (old) => {
            if (!old) return old;
            return old.map((t) =>
              t.id === event.taskId ? { ...t, status: newStatus } : t,
            );
          },
        );

        // Update individual task detail cache
        queryClient.setQueryData<Task>(
          queryKeys.tasks.detail(event.taskId),
          (old) => {
            if (!old) return old;
            return { ...old, status: newStatus };
          },
        );
      }
    });

    return unsub;
  }, [enabled, maxEntries, subscribeUser, queryClient]);

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  return { entries, clear };
}
