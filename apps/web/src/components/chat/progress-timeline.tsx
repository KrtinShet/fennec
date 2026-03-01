"use client";

import type { ChatMessage } from "@/lib/types";

interface TimelineEvent {
  type: "spawn" | "tool" | "text" | "complete" | "error";
  label: string;
  timestamp: string;
  toolName?: string;
}

function extractEvents(messages: ChatMessage[]): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  for (const msg of messages) {
    if (msg.role === "system" && msg.content.includes("spawned")) {
      events.push({ type: "spawn", label: "Agent spawned", timestamp: msg.createdAt });
    } else if (msg.role === "tool_use") {
      events.push({
        type: "tool",
        label: msg.toolName ?? "Tool call",
        timestamp: msg.createdAt,
        toolName: msg.toolName ?? undefined,
      });
    } else if (msg.role === "assistant" && msg.content.length > 0) {
      events.push({ type: "text", label: "Response", timestamp: msg.createdAt });
    }
  }

  return events;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function timeDiff(a: string, b: string): string {
  const diff = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000);
  if (diff < 1) return "";
  if (diff < 60) return `+${diff}s`;
  return `+${Math.floor(diff / 60)}m ${diff % 60}s`;
}

interface ProgressTimelineProps {
  messages: ChatMessage[];
  isComplete?: boolean;
}

export function ProgressTimeline({ messages, isComplete = false }: ProgressTimelineProps) {
  const events = extractEvents(messages);

  if (events.length === 0) return null;

  return (
    <div className="my-2 rounded-lg border border-border-subtle bg-bg-surface/30 px-4 py-3 animate-fade-in">
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-text-muted">
        Execution timeline
      </p>
      <div className="relative ml-2">
        {/* Vertical line */}
        <div className="absolute left-[3px] top-1 bottom-1 w-px bg-border-default" />

        {events.map((event, i) => {
          const prev = i > 0 ? events[i - 1] : undefined;
          const gap = prev ? timeDiff(prev.timestamp, event.timestamp) : "";

          return (
            <div key={i} className="relative flex items-start gap-3 pb-2 last:pb-0">
              {/* Dot */}
              <div className={`relative z-10 mt-1 h-[7px] w-[7px] shrink-0 rounded-full ${
                event.type === "spawn" ? "bg-teal-400 ring-2 ring-teal-400/20" :
                event.type === "error" ? "bg-fennec-red-400 ring-2 ring-fennec-red-400/20" :
                event.type === "complete" ? "bg-teal-400 ring-2 ring-teal-400/20" :
                "bg-text-muted/40"
              }`} />

              {/* Content */}
              <div className="flex flex-1 items-center gap-2 min-w-0">
                <span className={`truncate text-[11px] ${
                  event.type === "spawn" || event.type === "complete" ? "text-teal-400 font-medium" :
                  event.type === "error" ? "text-fennec-red-400" :
                  "text-text-secondary"
                }`}>
                  {event.label}
                </span>
                <span className="shrink-0 text-[9px] font-mono text-text-muted/50">
                  {formatTime(event.timestamp)}
                </span>
                {gap && (
                  <span className="shrink-0 text-[9px] font-mono text-text-muted/30">
                    {gap}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {/* Completion or running indicator */}
        {isComplete ? (
          <div className="relative flex items-start gap-3">
            <div className="relative z-10 mt-1 h-[7px] w-[7px] shrink-0 rounded-full bg-teal-400 ring-2 ring-teal-400/20" />
            <span className="text-[11px] font-medium text-teal-400">Done</span>
          </div>
        ) : (
          <div className="relative flex items-start gap-3">
            <div className="relative z-10 mt-1 h-[7px] w-[7px] shrink-0 rounded-full bg-teal-400 animate-pulse-dot" />
            <span className="text-[11px] text-text-secondary">Running...</span>
          </div>
        )}
      </div>
    </div>
  );
}
