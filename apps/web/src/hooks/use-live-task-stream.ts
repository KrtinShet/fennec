"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { getMockEventEmitter, type MockEvent } from "@/api/mock/events";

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

// ─── Sample data for simulated task lifecycle ───────────────────────────────

const TASK_TITLES = [
  "Implement OAuth2 flow with PKCE",
  "Add CSV export to reports page",
  "Build onboarding wizard",
  "Add Zod-compatible schema inference",
  "Fix N+1 query in billing endpoint",
  "Set up webhook delivery system",
  "Add rate limiting middleware",
  "Implement real-time notifications",
];

const AGENT_NAMES = [
  "claude-opus-worker-1",
  "claude-sonnet-worker-2",
  "claude-opus-worker-3",
  "claude-sonnet-worker-4",
];

const RUNNING_STATUSES = [
  "Analyzing code structure...",
  "Writing implementation...",
  "Running tests... 3/12 passed",
  "Running tests... 8/12 passed",
  "Running tests... 12/12 passed",
  "Formatting files with prettier...",
  "Compiling TypeScript... 0 errors",
  "Running lint checks...",
  "Applying changes to 3 files...",
  "Generating types from schema...",
  "Resolving merge conflicts...",
  "Updating test snapshots...",
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

let entryCounter = 0;

// ─── Hook ───────────────────────────────────────────────────────────────────

/**
 * Specialized hook for the dashboard's live task stream.
 * Simulates tasks starting, progressing (with changing status text),
 * and completing/failing over time.
 */
export function useLiveTaskStream(
  options?: UseLiveTaskStreamOptions,
): UseLiveTaskStreamResult {
  const maxEntries = options?.maxEntries ?? 20;
  const enabled = options?.enabled ?? true;
  const [entries, setEntries] = useState<LiveTaskEntry[]>([]);
  const maxEntriesRef = useRef(maxEntries);
  maxEntriesRef.current = maxEntries;

  // Track active entries for status progression
  const activeEntriesRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  // Guard against state updates after cleanup (Strict Mode double-render)
  const mountedRef = useRef(false);

  const addEntry = useCallback((entry: LiveTaskEntry) => {
    setEntries((prev) => {
      const next = [entry, ...prev.filter((e) => e.id !== entry.id)];
      if (next.length > maxEntriesRef.current) {
        return next.slice(0, maxEntriesRef.current);
      }
      return next;
    });
  }, []);

  const updateEntry = useCallback(
    (id: string, updates: Partial<LiveTaskEntry>) => {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === id
            ? { ...e, ...updates, updatedAt: new Date().toISOString() }
            : e,
        ),
      );
    },
    [],
  );

  // Listen to mock events and also schedule independent lifecycle simulations
  useEffect(() => {
    if (!enabled) return;

    mountedRef.current = true;

    const emitter = getMockEventEmitter();

    // Start emitter if not running
    if (!emitter.isRunning()) {
      emitter.start();
    }

    // Simulate a task lifecycle: starting -> running -> completed/failed
    function simulateTaskLifecycle() {
      if (!mountedRef.current) return;

      const id = `live_${++entryCounter}_${Date.now()}`;
      const taskId = `tsk_sim_${entryCounter}`;
      const agentName = pick(AGENT_NAMES);
      const taskTitle = pick(TASK_TITLES);
      const now = new Date().toISOString();

      // Phase 1: starting
      addEntry({
        id,
        taskId,
        agentName,
        phase: "starting",
        statusText: `Starting "${taskTitle}"...`,
        createdAt: now,
        updatedAt: now,
      });

      // Phase 2: running with progress updates
      const runningDelay = 1500 + Math.random() * 2000;
      const runTimer = setTimeout(() => {
        if (!mountedRef.current) return;
        updateEntry(id, { phase: "running", statusText: RUNNING_STATUSES[0] });

        const updateCount = 2 + Math.floor(Math.random() * 3);
        let elapsed = 0;
        for (let i = 1; i <= updateCount; i++) {
          const updateDelay = 2000 + Math.random() * 3000;
          elapsed += updateDelay;
          const timer = setTimeout(() => {
            if (!mountedRef.current) return;
            const statusIdx = Math.min(i, RUNNING_STATUSES.length - 1);
            updateEntry(id, {
              phase: "running",
              statusText: pick(RUNNING_STATUSES.slice(statusIdx)),
            });
          }, elapsed);
          activeEntriesRef.current.set(`${id}_progress_${i}`, timer);
        }

        // Phase 3: complete or fail
        const completionDelay = elapsed + 2000 + Math.random() * 2000;
        const completeTimer = setTimeout(() => {
          if (!mountedRef.current) return;
          const didFail = Math.random() < 0.15;
          updateEntry(id, {
            phase: didFail ? "failed" : "completed",
            statusText: didFail
              ? `Failed: test suite returned 2 errors`
              : `Completed "${taskTitle}" -- all criteria met`,
          });
          activeEntriesRef.current.delete(id);
        }, completionDelay);
        activeEntriesRef.current.set(id, completeTimer);
      }, runningDelay);
      activeEntriesRef.current.set(`${id}_run`, runTimer);
    }

    // Listen for agent_output events to feed the stream
    const handleEvent = (event: MockEvent) => {
      if (!mountedRef.current) return;
      if (event.type === "agent_output") {
        const id = `live_evt_${event.taskId}_${Date.now()}`;
        addEntry({
          id,
          taskId: event.taskId,
          agentName: event.agentName,
          phase: "running",
          statusText: event.line,
          createdAt: event.timestamp,
          updatedAt: event.timestamp,
        });
      }
    };

    const unsubOutput = emitter.on("agent_output", handleEvent);

    // Schedule initial batch of lifecycle simulations
    const initialTimers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 0; i < 2; i++) {
      const delay = 1000 + i * 4000;
      initialTimers.push(setTimeout(simulateTaskLifecycle, delay));
    }

    // Periodically spawn new lifecycle simulations
    const spawnInterval = setInterval(
      () => {
        simulateTaskLifecycle();
      },
      8000 + Math.random() * 6000,
    );

    const activeEntries = activeEntriesRef.current;
    return () => {
      mountedRef.current = false;
      unsubOutput();
      initialTimers.forEach(clearTimeout);
      clearInterval(spawnInterval);
      activeEntries.forEach((timer) => clearTimeout(timer));
      activeEntries.clear();
    };
  }, [enabled, addEntry, updateEntry]);

  const clear = useCallback(() => {
    setEntries([]);
    activeEntriesRef.current.forEach((timer) => clearTimeout(timer));
    activeEntriesRef.current.clear();
  }, []);

  return { entries, clear };
}
