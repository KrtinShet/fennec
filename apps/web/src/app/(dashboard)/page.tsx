"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import {
  Activity,
  AlertCircle,
  Bot,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCode2,
  Flame,
  Loader2,
  Play,
  ShieldCheck,
  Target,
  Terminal,
  Workflow,
  XCircle,
  Zap,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
} from "recharts";
import { useGetDashboard } from "@/api/dashboard";
import { useGetCosts } from "@/api/cost";
import { useGetActivity } from "@/api/activity";
import { useGetFlowApprovals } from "@/api/flow";
import {
  useLiveTaskStream,
  type LiveTaskPhase,
} from "@/hooks/use-live-task-stream";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useGetProjects } from "@/api/project";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ApprovalCard } from "@/components/flows/approval-card";
import type { ActivityType } from "@/types/activity";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

function formatRelativeTime(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function daysRemaining(endDate: string | null): number {
  if (!endDate) return 0;
  const diff = new Date(endDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

function formatCurrency(value: number | string | undefined): string {
  const num = Number(value);
  if (isNaN(num)) return "$0.00";
  return `$${num.toFixed(2)}`;
}

const ACTIVITY_ICONS: Record<ActivityType, typeof Play> = {
  task_started: Play,
  task_completed: CheckCircle2,
  task_failed: XCircle,
  system_event: Zap,
  flow_run_started: Workflow,
  flow_run_completed: Workflow,
  flow_run_failed: Workflow,
  flow_approval_pending: ShieldCheck,
};

const ACTIVITY_BG: Record<ActivityType, string> = {
  task_started: "bg-blue-500/10",
  task_completed: "bg-emerald-500/10",
  task_failed: "bg-red-500/10",
  system_event: "bg-amber-500/10",
  flow_run_started: "bg-blue-500/10",
  flow_run_completed: "bg-emerald-500/10",
  flow_run_failed: "bg-red-500/10",
  flow_approval_pending: "bg-amber-500/10",
};

const ACTIVITY_COLORS: Record<ActivityType, string> = {
  task_started: "text-blue-400",
  task_completed: "text-emerald-400",
  task_failed: "text-red-400",
  system_event: "text-amber-400",
  flow_run_started: "text-blue-400",
  flow_run_completed: "text-emerald-400",
  flow_run_failed: "text-red-400",
  flow_approval_pending: "text-amber-400",
};

const STATUS_DOT_COLORS: Record<string, string> = {
  done: "bg-emerald-400",
  completed: "bg-emerald-400",
  running: "bg-blue-400",
  pending: "bg-amber-400",
  queued: "bg-amber-400",
  failed: "bg-red-400",
  blocked: "bg-orange-400",
  cancelled: "bg-zinc-500",
};

// ─── Animated counter hook ───────────────────────────────────────────────────

function useAnimatedCounter(target: number, duration = 600): number {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const from = prevRef.current;
    const diff = target - from;
    if (diff === 0) return;
    const start = performance.now();
    let raf: number;
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + diff * eased;
      setDisplay(current);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return display;
}

// ─── Live task stream phase styling ─────────────────────────────────────────

const PHASE_ICON: Record<LiveTaskPhase, typeof Play> = {
  starting: Loader2,
  running: Terminal,
  completed: CheckCircle2,
  failed: AlertCircle,
};

const PHASE_COLOR: Record<LiveTaskPhase, string> = {
  starting: "text-amber-400",
  running: "text-blue-400",
  completed: "text-emerald-400",
  failed: "text-red-400",
};

const PHASE_BG: Record<LiveTaskPhase, string> = {
  starting: "bg-amber-500/10",
  running: "bg-blue-500/10",
  completed: "bg-emerald-500/10",
  failed: "bg-red-500/10",
};

// ─── Loading skeleton ────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-lg border border-border/30 bg-card/30 p-3.5 space-y-2"
          >
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>

      {/* Agent runs */}
      <div className="space-y-3">
        <Skeleton className="h-5 w-32" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-5 w-12 rounded-md" />
                </div>
                <Skeleton className="h-3 w-64" />
                <Skeleton className="h-1.5 w-full rounded-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Middle row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-32 w-32 rounded-full mx-auto" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-32 w-full rounded" />
          </CardContent>
        </Card>
      </div>

      {/* Activity */}
      <Card>
        <CardContent className="p-6 space-y-3">
          <Skeleton className="h-5 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Stat Card ──────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon: Icon,
  iconBg,
  iconColor,
}: {
  label: string;
  value: string | number;
  icon: typeof Activity;
  iconBg: string;
  iconColor: string;
}) {
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-lg border border-border/50",
        "bg-card/50 backdrop-blur-sm p-3.5",
        "transition-all duration-200 hover:border-border hover:bg-card/80",
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            {label}
          </p>
          <p className="text-2xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110",
            iconBg,
          )}
        >
          <Icon className={cn("h-4.5 w-4.5", iconColor)} />
        </div>
      </div>
    </div>
  );
}

// ─── Sprint Donut ────────────────────────────────────────────────────────────

function SprintDonut({
  completed,
  total,
  percentage,
}: {
  completed: number;
  total: number;
  percentage: number;
}) {
  const radius = 52;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width="128"
        height="128"
        viewBox="0 0 128 128"
        className="-rotate-90"
      >
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="oklch(0.25 0.005 260)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="oklch(0.65 0.2 160)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tracking-tight">{percentage}%</span>
        <span className="text-[11px] text-muted-foreground">
          {completed}/{total}
        </span>
      </div>
    </div>
  );
}

// ─── Cost Chart Tooltip ──────────────────────────────────────────────────────

function CostChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border/50 bg-card px-3 py-2 shadow-lg">
      <p className="text-[11px] text-muted-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-xs font-medium">
          {entry.dataKey === "total_usd" ? "Total" : entry.dataKey}: $
          {entry.value.toFixed(2)}
        </p>
      ))}
    </div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────────────────────────

export default function CockpitDashboard() {
  const { currentWorkspace, loading: wsLoading } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";
  const dashboard = useGetDashboard(projectId);
  const { timeSeries, costsLoading } = useGetCosts(projectId);
  const { events: activityEvents } = useGetActivity(projectId);
  const { approvals: pendingApprovals } = useGetFlowApprovals(projectId);

  const { entries: liveEntries } = useLiveTaskStream({ maxEntries: 8 });

  const { projects: projectsList } = useGetProjects(workspaceId);

  const projectMap = useMemo(() => {
    return new Map(projectsList.map((p) => [p.id, p.name]));
  }, [projectsList]);

  const last7Days = useMemo(() => {
    if (!timeSeries.length) return [];
    return timeSeries.slice(-7).map((point) => ({
      ...point,
      label: new Date(point.date).toLocaleDateString("en-US", {
        weekday: "short",
      }),
    }));
  }, [timeSeries]);

  // Compute stats from activity events
  const stats = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEvents = activityEvents.filter(
      (e) => new Date(e.timestamp).getTime() >= today.getTime(),
    );
    const completedToday = todayEvents.filter(
      (e) => e.type === "task_completed",
    ).length;
    return { completedToday };
  }, [activityEvents]);

  // Sorted activity feed (most recent first, capped at 15)
  const sortedActivity = useMemo(() => {
    return [...activityEvents]
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 15);
  }, [activityEvents]);

  const loading = wsLoading || dashboard.dashboardLoading;

  const { runningTasks, sprintProgress, costBurn } = dashboard;
  const activeSprint = sprintProgress.active;

  const animatedTotalCost = useAnimatedCounter(
    costBurn.summary?.total_usd ?? 0,
  );
  const animatedTodayCost = useAnimatedCounter(costBurn.todayCost);

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-border/50 bg-card px-3 py-1.5">
              <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-medium text-muted-foreground">
                {runningTasks.length} agent
                {runningTasks.length !== 1 ? "s" : ""} active
              </span>
            </div>
            <div className="text-xs text-muted-foreground/50">
              Press{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground text-[10px] font-mono">
                ⌘K
              </kbd>{" "}
              to search
            </div>
          </div>
        </div>

        {/* ── Stats Row ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Active Agents"
            value={runningTasks.length}
            icon={Bot}
            iconBg="bg-primary/10 ring-1 ring-primary/20"
            iconColor="text-primary"
          />
          <StatCard
            label="Tasks Done Today"
            value={stats.completedToday}
            icon={CheckCircle2}
            iconBg="bg-emerald-500/10 ring-1 ring-emerald-500/20"
            iconColor="text-emerald-400"
          />
          <StatCard
            label="Cost Today"
            value={formatCurrency(costBurn.todayCost)}
            icon={DollarSign}
            iconBg="bg-violet-500/10 ring-1 ring-violet-500/20"
            iconColor="text-violet-400"
          />
          <StatCard
            label="Pending Approvals"
            value={pendingApprovals.length}
            icon={ShieldCheck}
            iconBg="bg-amber-500/10 ring-1 ring-amber-500/20"
            iconColor="text-amber-400"
          />
        </div>

        {/* ── Active Agent Runs ───────────────────────────────────────── */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold tracking-tight">
              Active Agent Runs
            </h2>
          </div>

          {runningTasks.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <p className="text-sm text-muted-foreground">
                  No agents currently running in this workspace.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 stagger-list">
              {runningTasks.map((task) => {
                const run = task.agentRun;
                const projectName =
                  projectMap.get(task.project_id) ?? "unknown";
                return (
                  <Card
                    key={task.id}
                    className="group hover:border-border transition-colors duration-200"
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-medium truncate leading-tight">
                            {task.title}
                          </h3>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {projectName}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="shrink-0 border-blue-500/30 bg-blue-500/10 text-blue-300 text-[10px] font-mono"
                        >
                          {run?.progress ?? 0}%
                        </Badge>
                      </div>

                      {run && (
                        <p className="text-[11px] text-muted-foreground font-mono truncate">
                          {run.agentName}{" "}
                          <span className="text-muted-foreground/60">
                            {" "}
                            {run.model}
                          </span>
                        </p>
                      )}

                      <Progress value={run?.progress ?? 0} className="h-1" />

                      {run && (
                        <p className="text-xs text-muted-foreground/80 truncate">
                          {run.currentAction}
                        </p>
                      )}

                      <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                        {run && (
                          <>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatElapsed(run.elapsedMs)}
                            </span>
                            <span className="flex items-center gap-1">
                              <FileCode2 className="h-3 w-3" />
                              {run.filesChanged} file
                              {run.filesChanged !== 1 ? "s" : ""}
                            </span>
                          </>
                        )}
                        <Badge
                          className={cn(
                            "text-[9px] px-1.5 py-0",
                            task.priority === "critical"
                              ? "bg-red-500/15 text-red-300 border-red-500/30"
                              : task.priority === "high"
                                ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                                : "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
                          )}
                          variant="outline"
                        >
                          {task.priority}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Pending Approvals + Live Task Stream ────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pending Approvals */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold tracking-tight">
                Pending Approvals
              </h2>
              {pendingApprovals.length > 0 && (
                <Badge className="text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  {pendingApprovals.length}
                </Badge>
              )}
            </div>

            {pendingApprovals.length === 0 ? (
              <Card>
                <CardContent className="flex items-center justify-center py-8">
                  <p className="text-sm text-muted-foreground">
                    No pending approvals.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {pendingApprovals.map((run) => {
                  const flow = null as { name: string } | null; // TODO: fetch flow by ID from API
                  return (
                    <ApprovalCard
                      key={run.id}
                      run={run}
                      flowName={flow?.name ?? "Unknown Flow"}
                      onApprove={() => {}}
                      onReject={() => {}}
                      onDiscuss={() => {}}
                    />
                  );
                })}
              </div>
            )}
          </section>

          {/* Live Task Stream */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold tracking-tight">
                Live Task Stream
              </h2>
              {liveEntries.length > 0 && (
                <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse ml-1" />
              )}
            </div>

            <Card>
              <CardContent className="p-0">
                {liveEntries.length === 0 ? (
                  <div className="flex items-center justify-center py-8">
                    <p className="text-sm text-muted-foreground">
                      No live tasks streaming.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border/30 max-h-[320px] overflow-y-auto">
                    {liveEntries.map((entry) => {
                      const PhaseIcon = PHASE_ICON[entry.phase];
                      const phaseColor = PHASE_COLOR[entry.phase];
                      const phaseBg = PHASE_BG[entry.phase];
                      return (
                        <div
                          key={entry.id}
                          className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/30 transition-colors duration-150 animate-stream-fade-in"
                        >
                          <div
                            className={cn(
                              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                              phaseBg,
                            )}
                          >
                            <PhaseIcon
                              className={cn(
                                "h-3.5 w-3.5",
                                phaseColor,
                                entry.phase === "starting" && "animate-spin",
                              )}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-foreground/90 leading-relaxed truncate">
                              {entry.statusText}
                            </p>
                            <p className="text-[10px] text-muted-foreground/60 mt-0.5 font-mono">
                              {entry.agentName}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              "shrink-0 text-[9px] font-medium",
                              entry.phase === "completed"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                : entry.phase === "failed"
                                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                                  : entry.phase === "running"
                                    ? "border-blue-500/30 bg-blue-500/10 text-blue-300"
                                    : "border-amber-500/30 bg-amber-500/10 text-amber-300",
                            )}
                          >
                            {entry.phase}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>

        {/* ── Sprint Progress + Cost Burn ─────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sprint Progress */}
          <Card className="animate-slide-up">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-semibold tracking-tight">
                  Sprint Progress
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeSprint ? (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{activeSprint.name}</p>
                      {activeSprint.goal && (
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                          {activeSprint.goal}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant="outline"
                      className="text-[10px] border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    >
                      {daysRemaining(activeSprint.endDate)}d left
                    </Badge>
                  </div>

                  <div className="flex items-start gap-6">
                    <div className="shrink-0">
                      <SprintDonut
                        completed={sprintProgress.completedCount}
                        total={sprintProgress.totalCount}
                        percentage={sprintProgress.percentage}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
                      {activeSprint.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center gap-2.5 py-1 group/task"
                        >
                          <div className="relative h-2 w-2 shrink-0">
                            <div
                              className={cn(
                                "absolute inset-0 rounded-full",
                                STATUS_DOT_COLORS[task.status] ?? "bg-zinc-500",
                              )}
                            />
                            {task.status === "running" && (
                              <div className="absolute inset-0 rounded-full bg-blue-400 animate-pulse-ring" />
                            )}
                          </div>
                          <span
                            className={cn(
                              "text-xs truncate flex-1",
                              task.status === "done" ||
                                task.status === "completed"
                                ? "text-muted-foreground line-through"
                                : "text-foreground/90",
                            )}
                          >
                            {task.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-8">
                  <Target className="h-8 w-8 text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    No active sprint
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cost Burn */}
          <Card className="animate-slide-up" style={{ animationDelay: "50ms" }}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-sm font-semibold tracking-tight">
                  Cost Burn
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                      {formatCurrency(animatedTotalCost)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      period total
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium tabular-nums">
                      {formatCurrency(animatedTodayCost)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">today</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Budget usage</span>
                    <span
                      className={cn(
                        "font-medium",
                        costBurn.budgetUsedPercent > 80
                          ? "text-red-400"
                          : costBurn.budgetUsedPercent > 50
                            ? "text-amber-400"
                            : "text-emerald-400",
                      )}
                    >
                      {costBurn.budgetUsedPercent}%
                    </span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500 ease-out",
                        costBurn.budgetUsedPercent > 80
                          ? "bg-red-500"
                          : costBurn.budgetUsedPercent > 50
                            ? "bg-amber-500"
                            : "bg-emerald-500",
                      )}
                      style={{
                        width: `${Math.min(costBurn.budgetUsedPercent, 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground/60">
                    {formatCurrency(costBurn.summary?.total_usd ?? 0)} of{" "}
                    {formatCurrency(costBurn.budgetLimit)} budget
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground font-medium">
                  Last 7 days
                </p>
                <div className="h-[120px] w-full">
                  {!costsLoading && last7Days.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={last7Days}
                        margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
                      >
                        <defs>
                          <linearGradient
                            id="costGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#8b5cf6"
                              stopOpacity={0.3}
                            />
                            <stop
                              offset="100%"
                              stopColor="#8b5cf6"
                              stopOpacity={0.02}
                            />
                          </linearGradient>
                        </defs>
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 10, fill: "oklch(0.5 0 0)" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: "oklch(0.5 0 0)" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) => `$${v}`}
                        />
                        <RechartsTooltip
                          content={<CostChartTooltip />}
                          cursor={{
                            stroke: "oklch(0.4 0 0)",
                            strokeDasharray: "3 3",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="total_usd"
                          stroke="#8b5cf6"
                          strokeWidth={1.5}
                          fill="url(#costGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <Skeleton className="h-full w-full rounded" />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Activity Timeline (full width) ─────────────────────────── */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold tracking-tight">
              Activity Timeline
            </h2>
            <span className="text-[10px] text-muted-foreground/50 ml-auto tabular-nums">
              {sortedActivity.length} recent events
            </span>
          </div>

          <Card>
            <CardContent className="p-0">
              {sortedActivity.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm text-muted-foreground">
                    No recent activity.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/30 max-h-[400px] overflow-y-auto">
                  {sortedActivity.map((event) => {
                    const Icon = ACTIVITY_ICONS[event.type] ?? Zap;
                    const iconColor =
                      ACTIVITY_COLORS[event.type] ?? "text-zinc-400";
                    const iconBg = ACTIVITY_BG[event.type] ?? "bg-zinc-500/10";
                    return (
                      <div
                        key={event.id}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors duration-150"
                      >
                        <div
                          className={cn(
                            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
                            iconBg,
                          )}
                        >
                          <Icon className={cn("h-3.5 w-3.5", iconColor)} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-foreground/90 leading-relaxed">
                            {event.description}
                          </p>
                          <p className="text-[10px] text-muted-foreground/60 mt-0.5">
                            {event.actor}
                          </p>
                        </div>
                        <span className="text-[10px] text-muted-foreground/60 shrink-0 mt-0.5">
                          {formatRelativeTime(event.timestamp)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
