import { useCallback, useRef, useState, useEffect } from "react";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import type { DaemonEvent } from "../lib/types.js";
import { formatTimestamp, summarizeEvent } from "../lib/format.js";
import { Button, EmptyState } from "./ui/index.js";

const MAX_EVENTS = 500;

const EVENT_CATEGORIES: Record<string, string> = {
  "task.": "task",
  "agent.": "agent",
  "ci.": "ci",
  "pr.": "pr",
  "review.": "review",
  "knowledge.": "knowledge",
  "notification.": "notify",
};

function getCategory(eventName: string): string {
  for (const [prefix, label] of Object.entries(EVENT_CATEGORIES)) {
    if (eventName.startsWith(prefix)) return label;
  }
  return "system";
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
      <div className="flex items-center gap-3 border-b border-charcoal-50/20 px-4 py-2">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-2.5 py-1 text-xs text-cream-300 outline-none focus:border-teal-500/50"
        >
          {FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <Button
          variant={paused ? "primary" : "secondary"}
          size="sm"
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? "Resume" : "Pause"}
        </Button>

        <Button variant="secondary" size="sm" onClick={() => setEvents([])}>
          Clear
        </Button>

        <span className="ml-auto font-mono text-[11px] text-cream-500/40">
          {filtered.length}
        </span>
      </div>

      {/* Event list */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-20">
            <EmptyState
              title={events.length === 0 ? "Waiting for events..." : "No events match the current filter"}
            />
          </div>
        ) : (
          <div className="divide-y divide-charcoal-50/10">
            {filtered.map((event, i) => {
              const category = getCategory(event.event);
              const isExpanded = expanded === i;
              return (
                <div
                  key={`${event.ts}-${i}`}
                  onClick={() => setExpanded(isExpanded ? null : i)}
                  className="flex cursor-pointer items-start gap-3 px-4 py-2.5 transition-colors hover:bg-charcoal-50/5"
                >
                  <span className="mt-0.5 shrink-0 font-mono text-[11px] text-cream-500/40">
                    {formatTimestamp(event.ts)}
                  </span>
                  <span className="mt-0.5 shrink-0 text-[10px] font-medium uppercase tracking-widest text-cream-500/50">
                    {category}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs text-cream-300">
                      {event.event}
                    </span>
                    <span className="ml-3 text-xs text-cream-500/60">
                      {summarizeEvent(event.event, event.data)}
                    </span>
                    {isExpanded && (
                      <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-charcoal-500 p-3 font-mono text-[11px] text-cream-400">
                        {JSON.stringify(event.data, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
