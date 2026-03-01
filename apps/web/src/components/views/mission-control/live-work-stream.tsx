"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { DaemonEvent, Task } from "@/lib/types";
import { formatTimestamp, relativeTime } from "@/lib/format";
import { Badge, EmptyState, Pill, SectionHeader, StatusDot } from "@/components/ui";
import { useTasks } from "@/hooks/use-queries";

const MAX_EVENTS = 100;

/* ─── Event renderers ──────────────────────────────────── */

function TaskStatusChanged({ data }: { data: Record<string, unknown> }) {
  const taskId = String(data["taskId"] ?? "").slice(0, 8);
  const title = String(data["title"] ?? taskId);
  const from = String(data["from"] ?? "?").replace("_", " ");
  const to = String(data["to"] ?? "?").replace("_", " ");

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-text-secondary truncate">{title}</span>
      <div className="flex items-center gap-1.5">
        <Badge variant="muted" size="sm">{from}</Badge>
        <span className="text-text-muted/40 text-[10px]">&rarr;</span>
        <Badge variant="teal" size="sm">{to}</Badge>
      </div>
    </div>
  );
}

function TaskCreated({ data }: { data: Record<string, unknown> }) {
  const title = String(data["title"] ?? data["taskId"] ?? "unknown");
  return (
    <div className="animate-fade-in">
      <span className="text-xs text-text-secondary">New task: </span>
      <span className="text-xs font-medium text-text-primary">{title}</span>
    </div>
  );
}

function AgentSpawned({ data, onAgentClick, taskTitle }: { data: Record<string, unknown>; onAgentClick: (sid: string) => void; taskTitle?: string }) {
  const handle = data["handle"] as Record<string, unknown> | undefined;
  const sessionId = String(handle?.["sessionId"] ?? data["sessionId"] ?? "");
  const label = taskTitle ?? sessionId.slice(0, 8);

  return (
    <div className="flex items-center gap-3 rounded-md bg-teal-900/20 border border-teal-700/20 px-3 py-2" title={sessionId}>
      <StatusDot status="active" pulse />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-teal-300 truncate">{label}</span>
        </div>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onAgentClick(sessionId); }}
        className="text-[10px] font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
      >
        View Agent &rarr;
      </button>
    </div>
  );
}

function AgentCompleted({ data, taskTitle }: { data: Record<string, unknown>; taskTitle?: string }) {
  const handle = data["handle"] as Record<string, unknown> | undefined;
  const sessionId = String(handle?.["sessionId"] ?? data["sessionId"] ?? "");
  const label = taskTitle ?? sessionId.slice(0, 8);
  const duration = data["duration"] as number | undefined;

  return (
    <div className="flex items-center gap-3 rounded-md bg-bg-elevated border border-border-default px-3 py-2" title={sessionId}>
      <StatusDot status="completed" />
      <span className="text-xs text-text-secondary truncate">{label}</span>
      <span className="text-[10px] text-text-muted">completed</span>
      {duration !== undefined && (
        <span className="font-mono text-[10px] text-text-muted/50">{Math.round(duration / 1000)}s</span>
      )}
    </div>
  );
}

function AgentStuck({ data, taskTitle }: { data: Record<string, unknown>; taskTitle?: string }) {
  const handle = data["handle"] as Record<string, unknown> | undefined;
  const sessionId = String(handle?.["sessionId"] ?? data["sessionId"] ?? "");
  const label = taskTitle ?? sessionId.slice(0, 8);
  const reason = String(data["reason"] ?? "");

  return (
    <div className="flex items-center gap-3 rounded-md bg-fennec-red-900/20 border border-fennec-red-700/20 px-3 py-2" title={sessionId}>
      <StatusDot status="stuck" pulse />
      <span className="text-xs text-fennec-red-300 truncate">{label}</span>
      <span className="text-[10px] text-fennec-red-400 truncate">{reason || "Agent stuck"}</span>
    </div>
  );
}

function AgentMessage({ data }: { data: Record<string, unknown> }) {
  const [expanded, setExpanded] = useState(false);
  const message = String(data["message"] ?? "");
  const short = message.length > 60 ? message.slice(0, 60) + "..." : message;

  return (
    <div
      onClick={() => setExpanded((e) => !e)}
      className="cursor-pointer rounded-md bg-bg-surface/60 px-3 py-1.5"
    >
      <span className="font-mono text-[11px] text-text-secondary">
        {expanded ? message : short}
      </span>
    </div>
  );
}

function CiStatus({ passed }: { passed: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className={passed ? "text-teal-400" : "text-fennec-red-400"}>
        {passed ? "\u2713" : "\u2717"}
      </span>
      <span className="text-xs text-text-secondary">
        {passed ? "CI passed" : "CI failed"}
      </span>
    </div>
  );
}

function PrEvent({ data, type }: { data: Record<string, unknown>; type: "created" | "merged" }) {
  const taskId = String(data["taskId"] ?? "").slice(0, 8);
  return (
    <div className="flex items-center gap-2">
      <Badge variant={type === "merged" ? "teal" : "outline"} size="sm">
        PR {type}
      </Badge>
      {taskId && <span className="font-mono text-[10px] text-text-muted">task {taskId}</span>}
    </div>
  );
}

function GenericEvent({ event }: { event: DaemonEvent }) {
  return (
    <span className="font-mono text-[11px] text-text-muted">
      {event.event}
    </span>
  );
}

/* ─── Renderer dispatch ────────────────────────────────── */

function EventRow({
  event,
  onAgentClick,
  onTaskClick,
  tasks,
}: {
  event: DaemonEvent;
  onAgentClick: (sessionId: string) => void;
  onTaskClick: (taskId: string) => void;
  tasks: Task[];
}) {
  const { event: name, data = {}, ts } = event;
  const taskId = String(data["taskId"] ?? "");
  const handle = data["handle"] as Record<string, unknown> | undefined;
  const agentTaskId = String(data["taskId"] ?? handle?.["taskId"] ?? "");
  const taskTitle = agentTaskId ? tasks.find((t) => t.id === agentTaskId)?.title : undefined;

  let content: ReactNode;
  switch (name) {
    case "task.status_changed":
      content = (
        <div onClick={() => { if (taskId) onTaskClick(taskId); }} className={taskId ? "cursor-pointer" : ""}>
          <TaskStatusChanged data={data} />
        </div>
      );
      break;
    case "task.created":
      content = (
        <div onClick={() => { if (taskId) onTaskClick(taskId); }} className={taskId ? "cursor-pointer" : ""}>
          <TaskCreated data={data} />
        </div>
      );
      break;
    case "agent.spawned":
      content = <AgentSpawned data={data} onAgentClick={onAgentClick} taskTitle={taskTitle} />;
      break;
    case "agent.completed":
      content = <AgentCompleted data={data} taskTitle={taskTitle} />;
      break;
    case "agent.stuck":
      content = <AgentStuck data={data} taskTitle={taskTitle} />;
      break;
    case "agent.message":
      content = <AgentMessage data={data} />;
      break;
    case "ci.passed":
      content = <CiStatus passed />;
      break;
    case "ci.failed":
      content = <CiStatus passed={false} />;
      break;
    case "pr.created":
      content = <PrEvent data={data} type="created" />;
      break;
    case "pr.merged":
      content = <PrEvent data={data} type="merged" />;
      break;
    default:
      content = <GenericEvent event={event} />;
  }

  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums">
        {formatTimestamp(ts)}
      </span>
      <div className="min-w-0 flex-1">{content}</div>
      <span className="mt-0.5 shrink-0 text-[10px] text-text-muted/30">{relativeTime(ts)}</span>
    </div>
  );
}

/* ─── LiveWorkStream ───────────────────────────────────── */

interface LiveWorkStreamProps {
  events: DaemonEvent[];
  onAgentClick: (sessionId: string) => void;
  onTaskClick: (taskId: string) => void;
}

const STREAM_FILTERS = [
  { id: "all", label: "All" },
  { id: "task", label: "Task" },
  { id: "agent", label: "Agent" },
  { id: "ci", label: "CI" },
  { id: "pr", label: "PR" },
] as const;

export function LiveWorkStream({ events, onAgentClick, onTaskClick }: LiveWorkStreamProps) {
  const [filter, setFilter] = useState("all");
  const { data: tasks } = useTasks();
  const taskList = tasks ?? [];

  const filteredEvents = useMemo(() => {
    const list = events.slice(0, MAX_EVENTS);
    if (filter === "all") return list;
    return list.filter((e) => e.event.startsWith(filter + "."));
  }, [events, filter]);

  return (
    <div className="flex flex-col">
      <SectionHeader title="Live Work Stream" count={filteredEvents.length} />
      <div className="mt-2 flex items-center gap-1">
        {STREAM_FILTERS.map((f) => (
          <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </Pill>
        ))}
      </div>
      <div className="mt-3 flex-1 overflow-y-auto max-h-[calc(100vh-300px)]">
        {filteredEvents.length === 0 ? (
          <EmptyState title="Waiting for events..." description={filter === "all" ? "Activity will appear here as agents work" : `No "${filter}" events yet`} />
        ) : (
          <div className="divide-y divide-border-subtle">
            {filteredEvents.map((event, i) => (
              <EventRow
                key={`${event.ts}-${i}`}
                event={event}
                onAgentClick={onAgentClick}
                onTaskClick={onTaskClick}
                tasks={taskList}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
