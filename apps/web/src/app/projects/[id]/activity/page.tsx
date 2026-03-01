"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useEvents } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { relativeTime } from "@/lib/format";
import { Button, Card, EmptyState, Pill, SectionHeader } from "@/components/ui";
import type { EventRecord } from "@/lib/types";

const EVENT_TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "task", label: "Task" },
  { id: "agent", label: "Agent" },
  { id: "ci", label: "CI" },
  { id: "pr", label: "PR" },
  { id: "review", label: "Review" },
  { id: "knowledge", label: "Knowledge" },
] as const;

const TYPE_COLORS: Record<string, string> = {
  task: "bg-teal-500/20 text-teal-300 border-teal-500/30",
  agent: "bg-text-muted/10 text-text-secondary border-text-muted/20",
  ci: "bg-fennec-red-500/10 text-fennec-red-300 border-fennec-red-500/20",
  pr: "bg-teal-500/10 text-teal-400 border-teal-500/20",
  review: "bg-text-muted/10 text-text-secondary border-text-muted/20",
  knowledge: "bg-bg-sunken text-text-secondary border-border-default",
};

function getTypePrefix(type: string): string {
  const dot = type.indexOf(".");
  return dot > 0 ? type.slice(0, dot) : type;
}

export default function ActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { openPanel } = usePanelState();
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(50);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [wsEvents, setWsEvents] = useState<EventRecord[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const handleEventAction = useCallback((event: EventRecord) => {
    const payload = event.payload;
    const prefix = getTypePrefix(event.type);
    if (prefix === "task" && payload["taskId"]) {
      openPanel("task-detail", { taskId: String(payload["taskId"]) });
    } else if (prefix === "agent" && payload["sessionId"]) {
      openPanel("agent-theater", { sessionId: String(payload["sessionId"]) });
    }
  }, [openPanel]);

  const { data: events, isLoading } = useEvents({
    projectId: id,
    type: filter === "all" ? undefined : filter,
    limit,
  });

  // WebSocket for real-time updates
  useEffect(() => {
    const daemonUrl = process.env.NEXT_PUBLIC_DAEMON_URL ?? "http://localhost:4567";
    const wsUrl = daemonUrl.replace(/^http/, "ws") + "/ws/events";

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data as string) as { event: string; data: Record<string, unknown>; ts: number };
          // Only add events that match filter and project
          const prefix = getTypePrefix(data.event);
          if (filter !== "all" && prefix !== filter) return;

          const record: EventRecord = {
            id: Date.now(),
            type: data.event,
            payload: data.data,
            timestamp: new Date(data.ts).toISOString(),
          };
          setWsEvents((prev) => [record, ...prev].slice(0, 50));
        } catch {
          // ignore parse errors
        }
      };

      return () => {
        ws.close();
        wsRef.current = null;
      };
    } catch {
      // WebSocket not available
      return undefined;
    }
  }, [filter]);

  // Reset WS events when filter changes
  useEffect(() => {
    setWsEvents([]);
  }, [filter]);

  const allEvents = [...wsEvents, ...(events ?? [])];
  // Deduplicate by id
  const seen = new Set<number>();
  const dedupedEvents = allEvents.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader title="Activity Stream" count={dedupedEvents.length} />

        {/* Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {EVENT_TYPE_FILTERS.map((f) => (
            <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Pill>
          ))}
        </div>

        {/* Event list */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className="h-14 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : dedupedEvents.length === 0 ? (
          <EmptyState
            title="No activity"
            description={filter === "all" ? "Events are recorded as tasks execute, agents run, CI reports results, and PRs are created. Start by creating and executing a task." : `No "${filter}" events found. Try selecting a different filter or waiting for new events.`}
          />
        ) : (
          <div className="space-y-1">
            {dedupedEvents.map((event) => {
              const prefix = getTypePrefix(event.type);
              const colorClass = TYPE_COLORS[prefix] ?? "bg-bg-sunken text-text-muted border-border-default";
              const isExpanded = expandedId === event.id;

              return (
                <Card
                  key={event.id}
                  hover
                  className="px-4 py-2.5"
                  onClick={() => setExpandedId(isExpanded ? null : event.id)}
                >
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${colorClass}`}>
                      {event.type}
                    </span>
                    <span className="flex-1 min-w-0 text-xs text-text-secondary truncate">
                      {summarizePayload(event.payload)}
                    </span>
                    {(("taskId" in event.payload) || ("sessionId" in event.payload)) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleEventAction(event); }}
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-teal-400 bg-teal-500/10 hover:bg-teal-500/20 transition-colors"
                      >
                        Open
                      </button>
                    )}
                    <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
                      {relativeTime(event.timestamp)}
                    </span>
                  </div>

                  {/* Expanded payload */}
                  {isExpanded && (
                    <div className="mt-2 rounded-lg bg-bg-surface/50 p-3">
                      <pre className="text-[11px] text-text-secondary font-mono whitespace-pre-wrap break-all">
                        {JSON.stringify(event.payload, null, 2)}
                      </pre>
                    </div>
                  )}
                </Card>
              );
            })}

            {/* Load more */}
            {(events?.length ?? 0) >= limit && (
              <div className="flex justify-center pt-3">
                <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + 50)}>
                  Load more
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function summarizePayload(payload: Record<string, unknown>): string {
  if (payload["title"]) return String(payload["title"]);
  if (payload["taskId"]) return `Task ${String(payload["taskId"]).slice(0, 8)}`;
  if (payload["sessionId"]) return `Session ${String(payload["sessionId"]).slice(0, 8)}`;
  if (payload["message"]) {
    const msg = String(payload["message"]);
    return msg.length > 80 ? msg.slice(0, 80) + "..." : msg;
  }
  const keys = Object.keys(payload);
  return keys.length > 0 ? keys.slice(0, 3).join(", ") : "—";
}
