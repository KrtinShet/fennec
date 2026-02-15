"use client";

import { useState, useCallback } from "react";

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

// ─── Hook ───────────────────────────────────────────────────────────────────

/**
 * Hook for the dashboard's live task stream.
 * TODO: Connect to real WebSocket events for live agent output.
 */
export function useLiveTaskStream(
  _options?: UseLiveTaskStreamOptions,
): UseLiveTaskStreamResult {
  const [entries, setEntries] = useState<LiveTaskEntry[]>([]);

  const clear = useCallback(() => {
    setEntries([]);
  }, []);

  return { entries, clear };
}
