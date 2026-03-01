"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { relativeTime } from "@/lib/format";
import { Badge, Pill } from "@/components/ui";

/* ─── Types ───────────────────────────────────────────── */

interface TimelineEvent {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

interface EventTimelineProps {
  events: TimelineEvent[];
  className?: string;
}

/* ─── Event type config ───────────────────────────────── */

interface EventTypeConfig {
  color: string;
  dotColor: string;
  label: string;
}

const EVENT_TYPE_CONFIG: Record<string, EventTypeConfig> = {
  task_started:          { color: "text-teal-400",        dotColor: "bg-teal-400",        label: "Task Started" },
  task_completed:        { color: "text-teal-400",        dotColor: "bg-teal-400",        label: "Task Completed" },
  task_failed:           { color: "text-fennec-red-400",  dotColor: "bg-fennec-red-400",  label: "Task Failed" },
  milestone_reached:     { color: "text-blue-400",        dotColor: "bg-blue-400",        label: "Milestone Reached" },
  milestone_validated:   { color: "text-purple-400",      dotColor: "bg-purple-400",      label: "Milestone Validated" },
  milestone_started:     { color: "text-blue-400",        dotColor: "bg-blue-400",        label: "Milestone Started" },
  milestone_failed:      { color: "text-fennec-red-400",  dotColor: "bg-fennec-red-400",  label: "Milestone Failed" },
  replan:                { color: "text-orange-400",      dotColor: "bg-orange-400",      label: "Replan" },
  intervention:          { color: "text-orange-400",      dotColor: "bg-orange-400",      label: "Intervention" },
  context_injection:     { color: "text-text-muted",       dotColor: "bg-text-muted/60",    label: "Context Injection" },
  error:                 { color: "text-fennec-red-400",  dotColor: "bg-fennec-red-400",  label: "Error" },
  followup_created:      { color: "text-cyan-400",        dotColor: "bg-cyan-400",        label: "Follow-up Created" },
  agent_spawned:         { color: "text-teal-300",        dotColor: "bg-teal-300",        label: "Agent Spawned" },
  agent_completed:       { color: "text-teal-400",        dotColor: "bg-teal-400",        label: "Agent Completed" },
  validation_passed:     { color: "text-teal-400",        dotColor: "bg-teal-400",        label: "Validation Passed" },
  validation_failed:     { color: "text-fennec-red-400",  dotColor: "bg-fennec-red-400",  label: "Validation Failed" },
  mission_started:       { color: "text-teal-300",        dotColor: "bg-teal-300",        label: "Mission Started" },
  mission_completed:     { color: "text-teal-400",        dotColor: "bg-teal-400",        label: "Mission Completed" },
  mission_failed:        { color: "text-fennec-red-400",  dotColor: "bg-fennec-red-400",  label: "Mission Failed" },
  mission_paused:        { color: "text-text-secondary",       dotColor: "bg-text-secondary",       label: "Mission Paused" },
};

const DEFAULT_CONFIG: EventTypeConfig = {
  color: "text-text-muted",
  dotColor: "bg-border-default",
  label: "Event",
};

function getEventConfig(type: string): EventTypeConfig {
  // Exact match first
  if (EVENT_TYPE_CONFIG[type]) return EVENT_TYPE_CONFIG[type]!;

  // Try matching the suffix (e.g., "mission.task_started" -> "task_started")
  const suffix = type.includes(".") ? type.split(".").pop() ?? "" : "";
  if (suffix && EVENT_TYPE_CONFIG[suffix]) return EVENT_TYPE_CONFIG[suffix]!;

  // Color by keyword
  if (type.includes("fail") || type.includes("error")) {
    return { color: "text-fennec-red-400", dotColor: "bg-fennec-red-400", label: formatEventType(type) };
  }
  if (type.includes("complete") || type.includes("pass")) {
    return { color: "text-teal-400", dotColor: "bg-teal-400", label: formatEventType(type) };
  }

  return { ...DEFAULT_CONFIG, label: formatEventType(type) };
}

function formatEventType(type: string): string {
  const base = type.includes(".") ? (type.split(".").pop() ?? type) : type;
  return base.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ─── Filter categories ───────────────────────────────── */

const EVENT_FILTERS = [
  { id: "all", label: "All" },
  { id: "task", label: "Task" },
  { id: "milestone", label: "Milestone" },
  { id: "agent", label: "Agent" },
  { id: "error", label: "Errors" },
  { id: "other", label: "Other" },
] as const;

function matchesFilter(type: string, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === "error") return type.includes("fail") || type.includes("error");
  if (filter === "other") {
    return !type.includes("task") && !type.includes("milestone") && !type.includes("agent") && !type.includes("fail") && !type.includes("error");
  }
  return type.includes(filter);
}

/* ─── Payload description ─────────────────────────────── */

function describePayload(type: string, payload: Record<string, unknown>): string {
  const title = payload["title"] as string | undefined;
  const message = payload["message"] as string | undefined;
  const reason = payload["reason"] as string | undefined;
  const taskId = payload["taskId"] as string | undefined;
  const milestoneIndex = payload["milestoneIndex"] as number | undefined;

  if (title) return title;
  if (message) return message;
  if (reason) return reason;
  if (milestoneIndex !== undefined) return `Milestone #${milestoneIndex + 1}`;
  if (taskId) return `Task ${taskId.slice(0, 8)}`;

  return formatEventType(type);
}

/* ─── EventTimeline ───────────────────────────────────── */

export function EventTimeline({ events, className = "" }: EventTimelineProps) {
  const [filter, setFilter] = useState("all");
  const scrollRef = useRef<HTMLDivElement>(null);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => matchesFilter(e.type, filter));
  }, [events, filter]);

  // Auto-scroll to bottom when new events arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filteredEvents]);

  return (
    <div className={`flex flex-col ${className}`}>
      {/* Filter pills */}
      <div className="flex items-center gap-1 mb-3">
        {EVENT_FILTERS.map((f) => (
          <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </Pill>
        ))}
        <span className="ml-auto text-[10px] text-text-muted/40 font-mono tabular-nums">
          {filteredEvents.length} events
        </span>
      </div>

      {/* Timeline */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto max-h-[500px] pr-2"
      >
        {filteredEvents.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-text-muted/40">No events to display</p>
          </div>
        ) : (
          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-[7px] top-3 bottom-3 w-px bg-bg-sunken" />

            {/* Event rows */}
            <div className="space-y-0.5">
              {filteredEvents.map((event) => (
                <TimelineEventRow key={event.id} event={event} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── TimelineEventRow ────────────────────────────────── */

function TimelineEventRow({ event }: { event: TimelineEvent }) {
  const [expanded, setExpanded] = useState(false);
  const config = getEventConfig(event.type);
  const description = describePayload(event.type, event.payload);
  const hasDetails = Object.keys(event.payload).length > 0;

  return (
    <div className="py-1.5">
      {/* Summary row — always visible */}
      <button
        type="button"
        onClick={() => { if (hasDetails) setExpanded((p) => !p); }}
        className={`flex items-start gap-3 w-full text-left ${hasDetails ? "cursor-pointer" : "cursor-default"}`}
      >
        {/* Timeline dot */}
        <div className="relative z-10 mt-1.5 flex shrink-0 items-center justify-center">
          <span className={`block h-[9px] w-[9px] rounded-full ring-2 ring-bg-surface ${config.dotColor}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant={
                config.color.includes("red") ? "red" :
                config.color.includes("teal") ? "teal" :
                "muted"
              }
              size="sm"
            >
              {config.label}
            </Badge>
            <span className="font-mono text-[10px] text-text-muted/30 tabular-nums shrink-0">
              {relativeTime(event.createdAt)}
            </span>
            {hasDetails && (
              <svg
                className={`h-3 w-3 text-text-muted/40 transition-transform duration-150 ${expanded ? "rotate-90" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 5 7 7-7 7" />
              </svg>
            )}
          </div>
          <p className="mt-0.5 text-xs text-text-secondary leading-relaxed truncate">
            {description}
          </p>
        </div>
      </button>

      {/* Expanded payload details */}
      {expanded && hasDetails && (
        <div className="ml-6 mt-1.5 animate-fade-in">
          <pre className="max-h-40 overflow-auto rounded-lg bg-bg-surface border border-border-subtle p-2.5 whitespace-pre-wrap text-[11px] text-text-muted/60 font-mono">
            {JSON.stringify(event.payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
