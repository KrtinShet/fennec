"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { formatTimestamp } from "@/lib/format";
import type { DaemonEvent } from "@/lib/types";
import { Card, StatusDot } from "@/components/ui";

/* ─── Event Color Map ───────────────────────────────────── */

const EVENT_COLORS: Record<string, string> = {
  "task.created": "text-teal-400",
  "task.assigned": "text-teal-300",
  "task.started": "text-teal-400",
  "task.completed": "text-teal-500",
  "task.failed": "text-fennec-red-400",
  "agent.started": "text-violet-400",
  "agent.output": "text-text-secondary",
  "agent.tool_use": "text-yellow-400",
  "agent.stopped": "text-text-muted",
  "agent.error": "text-fennec-red-400",
  "proposal.submitted": "text-violet-300",
  "proposal.approved": "text-teal-400",
  "proposal.rejected": "text-fennec-red-300",
  "mission.started": "text-teal-400",
  "mission.completed": "text-teal-500",
  "mission.failed": "text-fennec-red-400",
  "system.error": "text-fennec-red-500",
};

function getEventColor(eventType: string): string {
  return EVENT_COLORS[eventType] ?? "text-text-muted";
}

/* ─── AgentStreamViewer ─────────────────────────────────── */

interface AgentStreamViewerProps {
  maxEvents?: number;
  className?: string;
}

export function AgentStreamViewer({ maxEvents = 200, className = "" }: AgentStreamViewerProps) {
  const [events, setEvents] = useState<DaemonEvent[]>([]);
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);

  // Keep ref in sync
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (event.event === "ping" || (event.data && "type" in event.data && event.data["type"] === "ping")) return;
      setEvents((prev) => {
        const next = [...prev, event];
        return next.length > maxEvents ? next.slice(next.length - maxEvents) : next;
      });
    },
    [maxEvents],
  );

  const { connected } = useDaemonEvents(handleEvent);

  // Auto-scroll unless paused
  useEffect(() => {
    if (!pausedRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events]);

  function handleMouseEnter() {
    setPaused(true);
  }

  function handleMouseLeave() {
    setPaused(false);
    // Scroll to bottom on resume
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }

  return (
    <Card className={`flex flex-col ${className}`}>
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2">
        <StatusDot status={connected ? "active" : "errored"} pulse={connected} />
        <span className="text-xs font-medium text-text-secondary">
          {connected ? "Live Agent Stream" : "Disconnected"}
        </span>
        {paused && (
          <span className="rounded-full bg-yellow-500/10 px-2 py-0.5 text-[10px] font-medium text-yellow-400 border border-yellow-500/20">
            Paused (hover)
          </span>
        )}
        <span className="ml-auto font-mono text-[10px] text-text-muted/40 tabular-nums">
          {events.length} events
        </span>
        <button
          onClick={() => setEvents([])}
          className="text-[10px] text-text-muted hover:text-text-secondary transition-colors"
        >
          Clear
        </button>
      </div>

      {/* Stream */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 space-y-0.5 font-mono text-[11px] max-h-[600px] min-h-[200px]"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {events.length === 0 ? (
          <div className="flex items-center justify-center h-full py-12">
            <p className="text-sm text-text-muted/40">Waiting for events...</p>
          </div>
        ) : (
          events.map((evt, i) => {
            const content =
              evt.data && typeof evt.data === "object"
                ? (evt.data as Record<string, unknown>)["content"] as string ??
                  (evt.data as Record<string, unknown>)["title"] as string ??
                  (evt.data as Record<string, unknown>)["message"] as string ??
                  ""
                : "";
            return (
              <div
                key={`${evt.ts}-${i}`}
                className="flex items-start gap-2 rounded px-1.5 py-0.5 hover:bg-bg-sunken"
              >
                <span className="shrink-0 text-text-muted/30 tabular-nums">
                  {formatTimestamp(evt.ts)}
                </span>
                <span className={`shrink-0 min-w-[120px] font-medium ${getEventColor(evt.event)}`}>
                  {evt.event}
                </span>
                <span className="flex-1 truncate text-text-secondary">
                  {content}
                </span>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
