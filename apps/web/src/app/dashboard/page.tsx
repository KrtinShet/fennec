"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useProjects, useTasks, useAgents, useCostSummary } from "@/hooks/use-queries";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { relativeTime } from "@/lib/format";
import { formatUsd } from "@/lib/format";
import type { DaemonEvent, Project, Task } from "@/lib/types";
import { Card, Metric, Badge, StatusDot, EmptyState, Skeleton, ProgressBar } from "@/components/ui";

/* ─── Status Cards ──────────────────────────────────────── */

function StatusCards({
  projectCount,
  agentCount,
  pendingApprovals,
  openTasks,
  totalCost,
}: {
  projectCount: number;
  agentCount: number;
  pendingApprovals: number;
  openTasks: number;
  totalCost: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
      <Card className="px-4 py-4">
        <Metric label="Projects" value={projectCount} accent="default" />
      </Card>
      <Card className="px-4 py-4">
        <Metric label="Active Agents" value={agentCount} accent="teal" />
      </Card>
      <Card className="px-4 py-4">
        <Metric
          label="Pending Approvals"
          value={pendingApprovals}
          accent={pendingApprovals > 0 ? "red" : "default"}
        />
      </Card>
      <Card className="px-4 py-4">
        <Metric label="Open Tasks" value={openTasks} accent="default" />
      </Card>
      <Card className="px-4 py-4">
        <Metric label="Total Cost" value={totalCost} accent="default" />
      </Card>
    </div>
  );
}

/* ─── Active Agents ─────────────────────────────────────── */

function ActiveAgents({
  agents,
  tasks,
}: {
  agents: { sessionId: string; taskId?: string; status?: string; startedAt?: number }[];
  tasks: Task[];
}) {
  if (agents.length === 0) {
    return (
      <Card className="p-4">
        <h3 className="mb-3 text-sm font-semibold text-text-primary">Active Agents</h3>
        <EmptyState title="No active agents" description="Agents appear here when they are running tasks." />
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <h3 className="mb-3 text-sm font-semibold text-text-primary">Active Agents</h3>
      <div className="space-y-2">
        {agents.map((agent) => {
          const task = tasks.find((t) => t.id === agent.taskId);
          const elapsed = agent.startedAt
            ? relativeTime(agent.startedAt)
            : "unknown";
          const statusKey = (agent.status === "active" || agent.status === "idle" || agent.status === "stuck" || agent.status === "completed" || agent.status === "errored")
            ? agent.status
            : "default" as const;

          return (
            <div
              key={agent.sessionId}
              className="flex items-center gap-3 rounded-lg border border-border-subtle px-3 py-2"
            >
              <StatusDot status={statusKey} pulse={statusKey === "active"} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-text-primary">
                  {task?.title ?? agent.sessionId.slice(0, 12)}
                </p>
                <p className="truncate text-[10px] text-text-muted">
                  {agent.sessionId.slice(0, 8)} &middot; {elapsed}
                </p>
              </div>
              <Badge variant={statusKey === "active" ? "teal" : statusKey === "stuck" ? "red" : "muted"} dot>
                {agent.status ?? "unknown"}
              </Badge>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ─── Recent Activity ───────────────────────────────────── */

function RecentActivity({ events }: { events: DaemonEvent[] }) {
  const colorMap: Record<string, string> = {
    "task.created": "text-teal-400",
    "task.completed": "text-teal-500",
    "task.failed": "text-fennec-red-400",
    "agent.started": "text-teal-300",
    "agent.stopped": "text-text-muted",
    "proposal.submitted": "text-violet-400",
    "proposal.approved": "text-teal-400",
    "proposal.rejected": "text-fennec-red-400",
  };

  return (
    <Card className="p-4">
      <h3 className="mb-3 text-sm font-semibold text-text-primary">Recent Activity</h3>
      {events.length === 0 ? (
        <EmptyState title="No recent activity" description="Events will appear here as agents work." />
      ) : (
        <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
          {events.slice(0, 10).map((evt, i) => (
            <div key={`${evt.ts}-${i}`} className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-bg-sunken">
              <span className={`mt-0.5 text-[10px] font-mono font-medium ${colorMap[evt.event] ?? "text-text-muted"}`}>
                {evt.event}
              </span>
              <span className="flex-1 truncate text-[11px] text-text-secondary">
                {evt.data && typeof evt.data === "object"
                  ? (evt.data as Record<string, unknown>)["title"] as string ??
                    (evt.data as Record<string, unknown>)["taskId"] as string ??
                    JSON.stringify(evt.data).slice(0, 80)
                  : ""}
              </span>
              <span className="shrink-0 text-[10px] text-text-muted/40 tabular-nums font-mono">
                {relativeTime(evt.ts)}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ─── Project Health Grid ───────────────────────────────── */

function ProjectGrid({
  projects,
  tasks,
  agents,
}: {
  projects: Project[];
  tasks: Task[];
  agents: { sessionId: string; taskId?: string; status?: string }[];
}) {
  if (projects.length === 0) return null;

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-text-primary">Project Health</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => {
          const projectTasks = tasks.filter((t) => t.projectId === project.id);
          const doneTasks = projectTasks.filter((t) => t.status === "done" || t.status === "closed");
          const openCount = projectTasks.filter((t) => t.status === "open" || t.status === "assigned").length;
          const inProgressCount = projectTasks.filter((t) => t.status === "in_progress").length;
          const reviewCount = projectTasks.filter((t) => t.status === "review").length;
          const projectAgents = agents.filter(
            (a) => a.taskId && projectTasks.some((t) => t.id === a.taskId),
          );
          const completionPct = projectTasks.length > 0
            ? Math.round((doneTasks.length / projectTasks.length) * 100)
            : 0;

          const health: "healthy" | "warning" | "critical" =
            projectTasks.some((t) => t.status === "review") ? "warning" :
            agents.some((a) => a.status === "stuck" && a.taskId && projectTasks.some((t) => t.id === a.taskId)) ? "critical" :
            "healthy";

          const healthColors = {
            healthy: "border-teal-500/20",
            warning: "border-yellow-500/20",
            critical: "border-fennec-red-500/20",
          };

          return (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <Card hover className={`p-4 border-l-2 ${healthColors[health]}`}>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium text-text-primary truncate">{project.name}</h4>
                  {projectAgents.length > 0 && (
                    <Badge variant="teal" dot pulse>
                      {projectAgents.length} agent{projectAgents.length !== 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-lg font-semibold text-text-primary tabular-nums">{openCount}</p>
                    <p className="text-[10px] text-text-muted">Open</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-teal-400 tabular-nums">{inProgressCount}</p>
                    <p className="text-[10px] text-text-muted">In Progress</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold text-text-secondary tabular-nums">{reviewCount}</p>
                    <p className="text-[10px] text-text-muted">Review</p>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-text-muted">Completion</span>
                    <span className="text-[10px] font-mono text-text-secondary tabular-nums">{completionPct}%</span>
                  </div>
                  <ProgressBar value={completionPct} color={health === "critical" ? "red" : "teal"} />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Dashboard Page ────────────────────────────────────── */

export default function DashboardPage() {
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: tasks, isLoading: tasksLoading } = useTasks();
  const { data: agents } = useAgents();
  const { data: costSummary } = useCostSummary();

  const [wsEvents, setWsEvents] = useState<DaemonEvent[]>([]);
  const handleEvent = useCallback((event: DaemonEvent) => {
    if (event.event === "ping" || (event.data && "type" in event.data && event.data["type"] === "ping")) return;
    setWsEvents((prev) => {
      const next = [event, ...prev];
      return next.length > 50 ? next.slice(0, 50) : next;
    });
  }, []);
  useDaemonEvents(handleEvent);

  const projectList = projects ?? [];
  const taskList = tasks ?? [];
  const agentList = agents ?? [];

  const pendingApprovals = useMemo(() => {
    return taskList.filter((t) => t.status === "review").length;
  }, [taskList]);

  const openTasks = useMemo(() => {
    return taskList.filter((t) => t.status === "open" || t.status === "assigned" || t.status === "in_progress").length;
  }, [taskList]);

  const isLoading = projectsLoading || tasksLoading;

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <h1 className="text-2xl font-bold text-text-primary">AutoDev Dashboard</h1>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i} className="px-4 py-6">
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-8 w-12" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="h-64 p-4"><Skeleton className="h-full w-full" /></Card>
          <Card className="h-64 p-4"><Skeleton className="h-full w-full" /></Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-text-primary">AutoDev Dashboard</h1>

      <StatusCards
        projectCount={projectList.length}
        agentCount={agentList.length}
        pendingApprovals={pendingApprovals}
        openTasks={openTasks}
        totalCost={formatUsd(costSummary?.totalCost ?? "0")}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ActiveAgents agents={agentList} tasks={taskList} />
        <RecentActivity events={wsEvents} />
      </div>

      <ProjectGrid projects={projectList} tasks={taskList} agents={agentList} />
    </div>
  );
}
