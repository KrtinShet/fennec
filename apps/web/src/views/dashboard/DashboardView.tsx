import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api.js";
import { usePolling } from "../../hooks/use-polling.js";
import { useTasks, useAgents } from "../../hooks/useDaemon.js";
import { useDaemonEvents } from "../../hooks/use-daemon-events.js";
import type {
  Project,
  Task,
  AgentHandle,
  CostSummary,
  DaemonEvent,
} from "../../lib/types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatUsd(amount: number | string): string {
  const n = Number(amount) || 0;
  return `$${n.toFixed(2)}`;
}

function formatTokens(count: number | string): string {
  const n = Number(count) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5) return "just now";
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatUptime(startedAt: number): string {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

function summarizeEvent(event: DaemonEvent): string {
  const data = event.data;
  switch (event.event) {
    case "task.created":
      return `Task created: ${String(data["title"] ?? data["taskId"] ?? "unknown")}`;
    case "task.assigned":
      return `Task ${String(data["taskId"] ?? "").slice(0, 8)} assigned`;
    case "task.status_changed":
      return `Task ${String(data["taskId"] ?? "").slice(0, 8)}: ${String(data["from"] ?? "?")} -> ${String(data["to"] ?? "?")}`;
    case "agent.spawned":
      return `Agent spawned: ${String((data["handle"] as Record<string, unknown>)?.["sessionId"] ?? "").slice(0, 8)}`;
    case "agent.completed":
      return `Agent completed task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    case "agent.stuck":
      return `Agent stuck: ${String(data["reason"] ?? "")}`;
    case "ci.failed":
      return "CI failed";
    case "ci.passed":
      return "CI passed";
    case "pr.created":
      return `PR created for task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    case "pr.merged":
      return `PR merged for task ${String(data["taskId"] ?? "").slice(0, 8)}`;
    default:
      return event.event;
  }
}

const EVENT_COLORS: Record<string, string> = {
  "task.": "text-blue-400",
  "agent.": "text-emerald-400",
  "ci.": "text-purple-400",
  "pr.": "text-amber-400",
  "review.": "text-pink-400",
  "knowledge.": "text-cyan-400",
};

function eventColor(name: string | undefined): string {
  if (!name) return "text-zinc-400";
  for (const [prefix, color] of Object.entries(EVENT_COLORS)) {
    if (name.startsWith(prefix)) return color;
  }
  return "text-zinc-400";
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ProjectCard({ project, tasks }: { project: Project; tasks: Task[] }) {
  const open = tasks.filter((t) => t.status === "open").length;
  const active = tasks.filter(
    (t) => t.status === "in_progress" || t.status === "assigned",
  ).length;
  const done = tasks.filter((t) => t.status === "done").length;
  const total = tasks.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 transition-colors hover:border-zinc-700">
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-zinc-200">
            {project.name}
          </h3>
          <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">
            {project.repoPath}
          </p>
        </div>
        <span className="ml-2 shrink-0 text-xs font-medium text-zinc-400">
          {pct}%
        </span>
      </div>

      {/* Progress bar */}
      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
        {total > 0 && (
          <div className="flex h-full">
            <div
              className="bg-green-500 transition-all"
              style={{ width: `${(done / total) * 100}%` }}
            />
            <div
              className="bg-blue-500 transition-all"
              style={{ width: `${(active / total) * 100}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-auto flex items-center gap-3 text-xs">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-zinc-600" />
          <span className="text-zinc-500">{open} open</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
          <span className="text-zinc-500">{active} active</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
          <span className="text-zinc-500">{done} done</span>
        </span>
      </div>
    </div>
  );
}

function CostCard({ summary }: { summary: CostSummary | null }) {
  if (!summary) {
    return (
      <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
        <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
          Cost Summary
        </h3>
        <p className="text-sm text-zinc-600">No cost data yet</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
        Cost Summary
      </h3>
      <p className="text-2xl font-semibold text-amber-400">
        {formatUsd(summary.totalCost)}
      </p>
      <p className="mt-1 text-[11px] text-zinc-500">total spend</p>
      <div className="mt-3 space-y-1.5 border-t border-zinc-800 pt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-500">Input tokens</span>
          <span className="font-medium text-zinc-300">
            {formatTokens(summary.totalInputTokens)}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-500">Output tokens</span>
          <span className="font-medium text-zinc-300">
            {formatTokens(summary.totalOutputTokens)}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-500">Events</span>
          <span className="font-medium text-zinc-300">
            {summary.eventCount}
          </span>
        </div>
      </div>
    </div>
  );
}

type AgentStatus = "active" | "idle" | "stuck" | "completed" | "errored";

interface AgentInfo {
  taskId?: string;
  status: AgentStatus;
  startedAt: number;
}

const AGENT_DOT: Record<AgentStatus, string> = {
  active: "bg-emerald-500 animate-pulse",
  idle: "bg-amber-500",
  stuck: "bg-red-500 animate-pulse",
  completed: "bg-zinc-500",
  errored: "bg-red-600",
};

const AGENT_TEXT: Record<AgentStatus, string> = {
  active: "text-emerald-400",
  idle: "text-amber-400",
  stuck: "text-red-400",
  completed: "text-zinc-400",
  errored: "text-red-500",
};

function AgentCard({
  handle,
  info,
}: {
  handle: AgentHandle;
  info: AgentInfo | undefined;
}) {
  const status: AgentStatus = info?.status ?? "active";
  return (
    <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3 transition-colors hover:border-zinc-700">
      <span
        className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${AGENT_DOT[status]}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-mono text-xs text-zinc-200">
            {handle.sessionId.slice(0, 8)}
          </span>
          <span
            className={`text-[10px] font-medium uppercase tracking-wider ${AGENT_TEXT[status]}`}
          >
            {status}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-3 text-[11px] text-zinc-500">
          {handle.pid && <span>PID {handle.pid}</span>}
          {info?.taskId && <span>Task {info.taskId.slice(0, 8)}</span>}
          {info?.startedAt && <span>{formatUptime(info.startedAt)}</span>}
        </div>
      </div>
    </div>
  );
}

function ActivityItem({ event }: { event: DaemonEvent }) {
  return (
    <div className="flex items-start gap-3 px-4 py-2 transition-colors hover:bg-zinc-800/30">
      <span
        className={`mt-0.5 text-[10px] font-medium uppercase tracking-wider ${eventColor(event.event)}`}
      >
        {event.event?.split(".")[0] ?? "event"}
      </span>
      <span className="min-w-0 flex-1 text-xs text-zinc-300">
        {summarizeEvent(event)}
      </span>
      <span className="shrink-0 text-[11px] text-zinc-600">
        {relativeTime(event.ts)}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

const MAX_ACTIVITY = 20;

export function DashboardView() {
  const { data: projects } = usePolling(() => api.projects.list(), 30_000);
  const { tasks } = useTasks();
  const { agents } = useAgents();
  const { data: costSummary } = usePolling(() => api.costs.summary(), 30_000);

  const [activity, setActivity] = useState<DaemonEvent[]>([]);
  const [agentMap, setAgentMap] = useState<Map<string, AgentInfo>>(new Map());
  const [, setTick] = useState(0);
  const tickRef = useRef<ReturnType<typeof setInterval>>();

  // Re-render every 30s so relative times stay fresh
  useEffect(() => {
    tickRef.current = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(tickRef.current);
  }, []);

  const handleEvent = useCallback((event: DaemonEvent) => {
    if (
      event.event === "ping" ||
      (event.data && "type" in event.data && event.data["type"] === "ping")
    )
      return;

    // Append to activity feed
    setActivity((prev) => {
      const next = [event, ...prev];
      return next.length > MAX_ACTIVITY ? next.slice(0, MAX_ACTIVITY) : next;
    });

    // Track agent state
    if (event.event.startsWith("agent.")) {
      setAgentMap((prev) => {
        const next = new Map(prev);
        const handle = event.data["handle"] as AgentHandle | undefined;
        const session = event.data["session"] as
          | Record<string, unknown>
          | undefined;

        if (event.event === "agent.spawned" && handle) {
          next.set(handle.sessionId, {
            taskId: session?.["taskId"] as string | undefined,
            status: "active",
            startedAt: event.ts,
          });
        }
        if (event.event === "agent.completed" && handle) {
          const existing = next.get(handle.sessionId);
          if (existing)
            next.set(handle.sessionId, { ...existing, status: "completed" });
        }
        if (event.event === "agent.stuck" && handle) {
          const existing = next.get(handle.sessionId);
          if (existing)
            next.set(handle.sessionId, { ...existing, status: "stuck" });
        }
        return next;
      });
    }
  }, []);

  useDaemonEvents(handleEvent);

  const projectList = (projects as Project[] | null) ?? [];
  const agentList = agents ?? [];
  const costData = costSummary as CostSummary | null;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto">
      <div className="space-y-6 p-6">
        {/* Row 1: Project cards + Cost summary */}
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Projects
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projectList.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                tasks={(tasks ?? []).filter((t) => t.projectId === project.id)}
              />
            ))}
            <CostCard summary={costData} />
          </div>
          {projectList.length === 0 && (
            <p className="mt-2 text-xs text-zinc-600">
              No projects registered yet
            </p>
          )}
        </section>

        {/* Row 2: Active agents */}
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Active Agents
            {agentList.length > 0 && (
              <span className="ml-2 text-zinc-600">({agentList.length})</span>
            )}
          </h2>
          {agentList.length === 0 ? (
            <p className="text-xs text-zinc-600">
              No active agents. Agents will appear here when tasks are assigned.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {agentList.map((handle) => (
                <AgentCard
                  key={handle.sessionId}
                  handle={handle}
                  info={agentMap.get(handle.sessionId)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Row 3: Recent activity */}
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-zinc-500">
            Recent Activity
          </h2>
          <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900/50">
            {activity.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-zinc-600">
                Waiting for events...
              </p>
            ) : (
              <div className="divide-y divide-zinc-800/50">
                {activity.map((event, i) => (
                  <ActivityItem key={`${event.ts}-${i}`} event={event} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
