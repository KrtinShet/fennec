import { useCallback, useRef, useState, useEffect } from "react";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import type { DaemonEvent } from "../lib/types.js";

const MAX_EVENTS = 500;

const EVENT_CATEGORIES: Record<string, { label: string; color: string }> = {
  "task.": { label: "Task", color: "text-blue-400" },
  "agent.": { label: "Agent", color: "text-emerald-400" },
  "ci.": { label: "CI", color: "text-purple-400" },
  "pr.": { label: "PR", color: "text-amber-400" },
  "review.": { label: "Review", color: "text-pink-400" },
  "knowledge.": { label: "Knowledge", color: "text-cyan-400" },
  "notification.": { label: "Notify", color: "text-orange-400" },
};

function getCategory(eventName: string): { label: string; color: string } {
  for (const [prefix, cat] of Object.entries(EVENT_CATEGORIES)) {
    if (eventName.startsWith(prefix)) return cat;
  }
  return { label: "System", color: "text-zinc-400" };
}

function formatTimestamp(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function summarizeEvent(event: DaemonEvent): string {
  const data = event.data;
  switch (event.event) {
    case "task.created":
      return `Task created: ${data["taskId"] ?? "unknown"}`;
    case "task.assigned":
      return `Task ${data["taskId"] ?? ""} assigned to agent ${data["agentSessionId"] ?? ""}`;
    case "task.status_changed":
      return `Task ${data["taskId"] ?? ""}: ${data["from"] ?? "?"} -> ${data["to"] ?? "?"}`;
    case "agent.spawned":
      return `Agent spawned for session ${(data["handle"] as Record<string, unknown>)?.["sessionId"] ?? ""}`;
    case "agent.completed":
      return `Agent completed task ${data["taskId"] ?? ""}`;
    case "agent.stuck":
      return `Agent stuck on task ${data["taskId"] ?? ""}: ${data["reason"] ?? ""}`;
    case "agent.message":
      return `Agent message: ${String(data["message"] ?? "").slice(0, 120)}`;
    case "ci.failed":
      return `CI failed for PR ${(data["pr"] as Record<string, unknown>)?.["url"] ?? ""}`;
    case "ci.passed":
      return `CI passed for PR ${(data["pr"] as Record<string, unknown>)?.["url"] ?? ""}`;
    case "pr.created":
      return `PR created for task ${data["taskId"] ?? ""}`;
    case "pr.merged":
      return `PR merged for task ${data["taskId"] ?? ""}`;
    case "review.commented":
      return `Review comments on PR ${(data["pr"] as Record<string, unknown>)?.["url"] ?? ""}`;
    default:
      return JSON.stringify(data).slice(0, 150);
  }
}

const FILTER_OPTIONS = [
  { value: "", label: "All events" },
  { value: "task.", label: "Task" },
  { value: "agent.", label: "Agent" },
  { value: "ci.", label: "CI" },
  { value: "pr.", label: "PR" },
  { value: "review.", label: "Review" },
  { value: "knowledge.", label: "Knowledge" },
];

export function ActivityFeed() {
  const [events, setEvents] = useState<DaemonEvent[]>([]);
  const [filter, setFilter] = useState("");
  const [paused, setPaused] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const handleEvent = useCallback((event: DaemonEvent) => {
    if (event.event === "ping" || (event.data && "type" in event.data && event.data["type"] === "ping")) return;
    setEvents((prev) => {
      const next = [event, ...prev];
      return next.length > MAX_EVENTS ? next.slice(0, MAX_EVENTS) : next;
    });
  }, []);

  useDaemonEvents(handleEvent);

  // Auto-scroll to top when new events arrive (if not paused)
  useEffect(() => {
    if (!pausedRef.current && listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [events.length]);

  const filtered = filter
    ? events.filter((e) => e.event.startsWith(filter))
    : events;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-2">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-300 outline-none focus:border-zinc-500"
        >
          {FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          onClick={() => setPaused((p) => !p)}
          className={`rounded px-2 py-1 text-xs transition-colors ${
            paused
              ? "bg-amber-900/50 text-amber-400"
              : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
          }`}
        >
          {paused ? "Paused" : "Pause"}
        </button>

        <button
          onClick={() => setEvents([])}
          className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200"
        >
          Clear
        </button>

        <span className="ml-auto text-xs text-zinc-600">
          {filtered.length} event{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Event list */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-20">
            <p className="text-sm text-zinc-600">
              {events.length === 0
                ? "Waiting for events..."
                : "No events match the current filter"}
            </p>
          </div>
        ) : (
          <table className="w-full">
            <tbody>
              {filtered.map((event, i) => {
                const cat = getCategory(event.event);
                const isExpanded = expanded === i;
                return (
                  <tr
                    key={`${event.ts}-${i}`}
                    onClick={() => setExpanded(isExpanded ? null : i)}
                    className="cursor-pointer border-b border-zinc-900 hover:bg-zinc-900/50"
                  >
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-zinc-600">
                      {formatTimestamp(event.ts)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">
                      <span
                        className={`rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${cat.color}`}
                      >
                        {cat.label}
                      </span>
                    </td>
                    <td className="w-full px-2 py-2">
                      <span className="text-xs text-zinc-300">
                        {event.event}
                      </span>
                      <span className="ml-3 text-xs text-zinc-500">
                        {summarizeEvent(event)}
                      </span>
                      {isExpanded && (
                        <pre className="mt-2 max-h-48 overflow-auto rounded bg-zinc-950 p-2 font-mono text-[11px] text-zinc-400">
                          {JSON.stringify(event.data, null, 2)}
                        </pre>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
