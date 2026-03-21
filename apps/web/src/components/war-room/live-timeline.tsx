"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui";
import { formatTimestamp } from "@/lib/format";

/* ─── Types ────────────────────────────────────────────── */

export interface TimelineEvent {
  id: string;
  timestamp: number;
  agentSessionId: string;
  toolName: string;
  target: string;
  status: "ok" | "error" | "running";
  durationMs: number | null;
}

/* ─── Helpers ──────────────────────────────────────────── */

const TOOL_COLORS: Record<string, string> = {
  Read: "text-blue-400",
  Write: "text-teal-400",
  Edit: "text-teal-400",
  Bash: "text-amber-400",
  Grep: "text-purple-400",
  Glob: "text-purple-400",
  Search: "text-purple-400",
};

function getToolColor(name: string): string {
  // Check exact match first, then partial match
  if (TOOL_COLORS[name]) return TOOL_COLORS[name]!;
  const lower = name.toLowerCase();
  if (lower.includes("read")) return "text-blue-400";
  if (lower.includes("write") || lower.includes("edit")) return "text-teal-400";
  if (lower.includes("bash") || lower.includes("exec")) return "text-amber-400";
  if (lower.includes("grep") || lower.includes("search") || lower.includes("glob")) return "text-purple-400";
  return "text-text-secondary";
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "...";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const STATUS_INDICATORS: Record<string, string> = {
  ok: "text-teal-400",
  error: "text-fennec-red-400",
  running: "text-amber-400 animate-pulse-dot",
};

const MAX_EVENTS = 100;

/* ─── Component ────────────────────────────────────────── */

interface LiveTimelineProps {
  events: TimelineEvent[];
  isLoading: boolean;
}

export function LiveTimeline({ events, isLoading }: LiveTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [prevEventCount, setPrevEventCount] = useState(0);

  // Auto-scroll to bottom when new events come in (unless user is hovering)
  useEffect(() => {
    if (!isHovering && events.length > prevEventCount && containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
    setPrevEventCount(events.length);
  }, [events.length, isHovering, prevEventCount]);

  const handleMouseEnter = useCallback(() => setIsHovering(true), []);
  const handleMouseLeave = useCallback(() => setIsHovering(false), []);

  if (isLoading) {
    return (
      <Card className="px-5 py-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Timeline
        </h3>
        <div className="space-y-1.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-5 animate-shimmer rounded bg-bg-sunken" />
          ))}
        </div>
      </Card>
    );
  }

  const visibleEvents = events.slice(0, MAX_EVENTS);

  return (
    <Card className="px-5 py-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Timeline
          {!isHovering && events.length > 0 && (
            <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse-dot" />
          )}
        </h3>
        <span className="text-[10px] text-text-muted/40 tabular-nums">
          {events.length} events
        </span>
      </div>

      <div
        ref={containerRef}
        className="max-h-64 overflow-y-auto space-y-0.5"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {visibleEvents.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs text-text-muted/50">No tool calls yet</p>
          </div>
        ) : (
          visibleEvents.map((event, i) => (
            <div
              key={event.id}
              className={`flex items-center gap-2 rounded px-2 py-1 font-mono text-[11px] transition-colors hover:bg-bg-elevated/50 ${
                i === 0 ? "animate-fade-in" : ""
              } ${event.status === "error" ? "bg-fennec-red-900/5" : ""}`}
            >
              {/* Timestamp */}
              <span className="text-text-muted/50 tabular-nums shrink-0 w-[62px]">
                {formatTimestamp(event.timestamp)}
              </span>

              {/* Agent ID (short) */}
              <span className="text-text-muted/40 shrink-0 w-[52px] truncate">
                {event.agentSessionId.slice(0, 6)}
              </span>

              {/* Tool name */}
              <span className={`font-medium shrink-0 w-[48px] ${getToolColor(event.toolName)}`}>
                {event.toolName.length > 6 ? event.toolName.slice(0, 6) : event.toolName}
              </span>

              {/* Target */}
              <span className="text-text-secondary truncate flex-1 min-w-0">
                {event.target}
              </span>

              {/* Status */}
              <span className={`shrink-0 ${STATUS_INDICATORS[event.status] ?? ""}`}>
                {event.status === "ok" ? "ok" : event.status === "error" ? "err" : "..."}
              </span>

              {/* Duration */}
              <span className="text-text-muted/40 tabular-nums shrink-0 w-[44px] text-right">
                {formatDuration(event.durationMs)}
              </span>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
