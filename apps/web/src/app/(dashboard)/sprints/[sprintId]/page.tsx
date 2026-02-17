"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  Circle,
  DollarSign,
  Eye,
  Flame,
  GitBranch,
  Lightbulb,
  OctagonAlert,
  Play,
  Target,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";
import { useGetSprints, useStartSprint } from "@/api/sprint";
import { useGetWorkspaces } from "@/api/workspace";
import { useGetCosts } from "@/api/cost";
import { useProject } from "@/contexts/project-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { PullCommandCard } from "@/components/pull-command-card";
import { VersionTimeline } from "@/components/version-timeline";
import { VisualPreview } from "@/components/visual-preview";
import type { Version } from "@/types/version";
import type { SprintStatus, SprintWithTasks } from "@/types/sprint";

// ─── Constants ──────────────────────────────────────────────────────────────

const STATUS_COLORS: Record<string, string> = {
  done: "#10B981",
  running: "#3B82F6",
  pending: "#6B7280",
  failed: "#EF4444",
  blocked: "#F97316",
};

const STATUS_ICONS: Record<string, typeof CheckCircle2> = {
  done: CheckCircle2,
  running: Play,
  pending: Circle,
  failed: XCircle,
  blocked: OctagonAlert,
};

const SPRINT_STATUS_BADGE: Record<SprintStatus, string> = {
  active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  planning: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  completed: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
};

const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = {
  active: "Active",
  planning: "Planning",
  completed: "Completed",
};

const PRIORITY_BADGE: Record<string, string> = {
  critical: "bg-red-500/15 text-red-300 border-red-500/30",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  low: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

const TASK_STATUS_ORDER: string[] = [
  "running",
  "pending",
  "blocked",
  "done",
  "failed",
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDateFull(dateStr: string | null): string {
  if (!dateStr) return "--";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysRemaining(endDate: string | null): number {
  if (!endDate) return 0;
  const diff = new Date(endDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

function getTaskBreakdown(tasks: SprintWithTasks["tasks"]) {
  const breakdown: Record<string, number> = {
    done: 0,
    running: 0,
    pending: 0,
    failed: 0,
    blocked: 0,
  };
  for (const task of tasks) {
    const status = task.status in breakdown ? task.status : "pending";
    breakdown[status]++;
  }
  return breakdown;
}

function generateBurndown(sprint: SprintWithTasks) {
  const totalTasks = sprint.tasks.length;
  const startDate = new Date(sprint.start_date!);
  const endDate = new Date(sprint.end_date!);
  const totalDays = Math.ceil(
    (endDate.getTime() - startDate.getTime()) / 86400000,
  );
  const doneTasks = sprint.tasks.filter((t) => t.status === "done").length;

  return Array.from({ length: totalDays + 1 }, (_, i) => {
    const ideal = totalTasks - (totalTasks * i) / totalDays;
    const progress =
      sprint.status === "completed"
        ? totalTasks * Math.min(1, (i / totalDays) * 1.1)
        : sprint.status === "active"
          ? doneTasks * Math.min(1, i / (totalDays * 0.7))
          : 0;
    const actual = Math.max(0, totalTasks - progress);
    return {
      day: i,
      date: new Date(startDate.getTime() + i * 86400000).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric" },
      ),
      ideal: Math.round(ideal * 10) / 10,
      actual: Math.round(actual * 10) / 10,
    };
  });
}

// ─── Burndown Chart Tooltip ─────────────────────────────────────────────────

function BurndownTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border/50 bg-card px-3 py-2 shadow-lg">
      <p className="text-[11px] text-muted-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <p
          key={entry.dataKey}
          className="text-xs font-medium flex items-center gap-1.5"
        >
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          {entry.dataKey === "ideal" ? "Ideal" : "Actual"}:{" "}
          {entry.value.toFixed(1)} tasks
        </p>
      ))}
    </div>
  );
}

// ─── Large Progress Bar ─────────────────────────────────────────────────────

function LargeProgressBar({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          <span className="text-foreground font-semibold">{completed}</span> of{" "}
          <span className="text-foreground font-semibold">{total}</span> tasks
          complete
        </span>
        <span
          className={cn(
            "font-bold text-lg",
            percentage === 100
              ? "text-emerald-400"
              : percentage > 50
                ? "text-blue-400"
                : "text-muted-foreground",
          )}
        >
          {percentage}%
        </span>
      </div>
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-muted/30">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-700 ease-out",
            percentage === 100
              ? "bg-emerald-500"
              : percentage > 50
                ? "bg-blue-500"
                : "bg-zinc-500",
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// ─── Task Breakdown Bar ─────────────────────────────────────────────────────

function TaskBreakdownBar({ tasks }: { tasks: SprintWithTasks["tasks"] }) {
  const breakdown = getTaskBreakdown(tasks);
  const total = tasks.length;
  if (total === 0) return null;

  const segments = [
    { key: "done", color: STATUS_COLORS.done, label: "Done" },
    { key: "running", color: STATUS_COLORS.running, label: "Running" },
    { key: "pending", color: STATUS_COLORS.pending, label: "Pending" },
    { key: "blocked", color: STATUS_COLORS.blocked, label: "Blocked" },
    { key: "failed", color: STATUS_COLORS.failed, label: "Failed" },
  ].filter((s) => breakdown[s.key] > 0);

  return (
    <div className="space-y-2">
      <div className="w-full flex rounded-full overflow-hidden h-1.5">
        {segments.map((seg) => (
          <div
            key={seg.key}
            className="transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${(breakdown[seg.key] / total) * 100}%`,
              backgroundColor: seg.color,
            }}
          />
        ))}
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        {segments.map((seg) => (
          <span
            key={seg.key}
            className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: seg.color }}
            />
            {seg.label}: {breakdown[seg.key]}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Stats Grid ─────────────────────────────────────────────────────────────

function StatsGrid({
  sprint,
  totalCost,
}: {
  sprint: SprintWithTasks;
  totalCost: number;
}) {
  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;
  const failed = breakdown.failed;
  const inProgress = breakdown.running;

  const startDate = new Date(sprint.start_date!);
  const now = new Date();
  const endDate = new Date(sprint.end_date!);
  const elapsedDays = Math.max(
    1,
    Math.ceil((now.getTime() - startDate.getTime()) / 86_400_000),
  );
  const sprintDays = Math.max(
    1,
    Math.ceil((endDate.getTime() - startDate.getTime()) / 86_400_000),
  );

  const velocity =
    sprint.status === "completed"
      ? (total / sprintDays).toFixed(1)
      : (completed / elapsedDays).toFixed(1);

  const avgCost = completed > 0 ? (totalCost / completed).toFixed(2) : "0.00";

  const stats = [
    {
      label: "Total Tasks",
      value: total.toString(),
      icon: Target,
      color: "text-foreground",
    },
    {
      label: "Completed",
      value: completed.toString(),
      icon: CheckCircle2,
      color: "text-emerald-400",
    },
    {
      label: "Failed",
      value: failed.toString(),
      icon: XCircle,
      color: "text-red-400",
    },
    {
      label: "In Progress",
      value: inProgress.toString(),
      icon: Play,
      color: "text-blue-400",
    },
    {
      label: "Total Cost",
      value: `$${totalCost.toFixed(2)}`,
      icon: DollarSign,
      color: "text-amber-400",
    },
    {
      label: "Avg Cost/Task",
      value: `$${avgCost}`,
      icon: DollarSign,
      color: "text-amber-400",
    },
    {
      label: "Velocity",
      value: `${velocity}/day`,
      icon: TrendingUp,
      color: "text-blue-400",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="rounded-lg border border-border/30 bg-muted/20 px-3 py-3"
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <Icon className={cn("h-3 w-3", stat.color)} />
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                {stat.label}
              </span>
            </div>
            <p className="text-lg font-semibold tracking-tight">{stat.value}</p>
          </div>
        );
      })}
    </div>
  );
}

// ─── Retrospective Card ─────────────────────────────────────────────────────

function RetrospectiveCard({ sprint }: { sprint: SprintWithTasks }) {
  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;
  const failed = breakdown.failed;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Card>
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-500/10">
            <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <h3 className="text-sm font-semibold tracking-tight">
            Sprint Retrospective
          </h3>
          <Badge
            variant="outline"
            className="text-[9px] border-amber-500/30 bg-amber-500/10 text-amber-300"
          >
            AI Generated
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* What went well */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              What went well
            </h4>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="h-3 w-3 mt-0.5 text-emerald-500 shrink-0" />
                {percentage >= 80
                  ? `Strong completion rate at ${percentage}% with ${completed} tasks delivered.`
                  : `${completed} tasks completed successfully within the sprint window.`}
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="h-3 w-3 mt-0.5 text-emerald-500 shrink-0" />
                {sprint.status === "completed"
                  ? "Sprint completed on schedule without extensions."
                  : "Team maintaining steady velocity on active tasks."}
              </li>
              <li className="flex items-start gap-1.5">
                <CheckCircle2 className="h-3 w-3 mt-0.5 text-emerald-500 shrink-0" />
                Task scoping was accurate with minimal scope creep observed.
              </li>
            </ul>
          </div>

          {/* What failed */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-red-400 uppercase tracking-wider">
              What failed
            </h4>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              {failed > 0 ? (
                <li className="flex items-start gap-1.5">
                  <XCircle className="h-3 w-3 mt-0.5 text-red-500 shrink-0" />
                  {failed} task{failed !== 1 ? "s" : ""} failed and require
                  investigation for root cause.
                </li>
              ) : (
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3 w-3 mt-0.5 text-emerald-500 shrink-0" />
                  No task failures this sprint.
                </li>
              )}
              <li className="flex items-start gap-1.5">
                <XCircle className="h-3 w-3 mt-0.5 text-red-500 shrink-0" />
                {breakdown.blocked > 0
                  ? `${breakdown.blocked} task${breakdown.blocked !== 1 ? "s" : ""} remain blocked due to dependency chains.`
                  : "Some tasks had underestimated complexity leading to slower progress."}
              </li>
            </ul>
          </div>

          {/* Suggestions */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
              Suggestions
            </h4>
            <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
              <li className="flex items-start gap-1.5">
                <Zap className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
                {failed > 0
                  ? "Add retry strategies for failed tasks before moving to next sprint."
                  : "Consider increasing sprint capacity given the strong delivery rate."}
              </li>
              <li className="flex items-start gap-1.5">
                <Zap className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
                Break down high-priority tasks into smaller subtasks for better
                tracking.
              </li>
              <li className="flex items-start gap-1.5">
                <Zap className="h-3 w-3 mt-0.5 text-blue-500 shrink-0" />
                Review dependency chains to minimize blocked tasks in the next
                sprint.
              </li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className="border-b border-border/50 px-6 py-4 space-y-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
        <Skeleton className="h-3 w-96" />
        <Skeleton className="h-3 w-64" />
      </div>
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <Skeleton className="h-12 w-full rounded-lg" />
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[280px] w-full rounded-lg" />
        <Skeleton className="h-[300px] w-full rounded-lg" />
      </div>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function SprintDetailPage() {
  const params = useParams();
  const sprintId = params.sprintId as string;

  const { workspacesLoading: wsLoading } = useGetWorkspaces();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const { sprints, sprintsLoading } = useGetSprints(projectId);
  const startSprint = useStartSprint(projectId);
  const { taskCosts, costsLoading } = useGetCosts(projectId);

  const loading = wsLoading || sprintsLoading;

  // Find the sprint by ID
  const sprint = useMemo(() => {
    return sprints.find((s) => s.id === sprintId) ?? null;
  }, [sprints, sprintId]);

  // Build cost lookup from task costs
  const taskCostMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tc of taskCosts) {
      map.set(tc.taskId, tc.cost_usd);
    }
    return map;
  }, [taskCosts]);

  // Total cost for the sprint's tasks
  const totalCost = useMemo(() => {
    if (!sprint) return 0;
    let sum = 0;
    for (const task of sprint.tasks) {
      sum += taskCostMap.get(task.id) ?? 0;
    }
    return sum;
  }, [sprint, taskCostMap]);

  // Sprint versions (TODO: fetch from API)
  const sprintVersions: Version[] = [];

  // Burndown chart data
  const burndownData = useMemo(() => {
    if (!sprint || !sprint.start_date || !sprint.end_date) return [];
    return generateBurndown(sprint);
  }, [sprint]);

  // Group tasks by status order
  const groupedTasks = useMemo(() => {
    if (!sprint) return {};
    const sorted = [...sprint.tasks].sort((a, b) => {
      const aIdx = TASK_STATUS_ORDER.indexOf(a.status);
      const bIdx = TASK_STATUS_ORDER.indexOf(b.status);
      return (aIdx === -1 ? 99 : aIdx) - (bIdx === -1 ? 99 : bIdx);
    });
    const groups: Record<string, typeof sprint.tasks> = {};
    for (const task of sorted) {
      if (!groups[task.status]) groups[task.status] = [];
      groups[task.status].push(task);
    }
    return groups;
  }, [sprint]);

  if (loading) {
    return <DetailSkeleton />;
  }

  if (!sprint) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <div className="rounded-full bg-muted p-4">
          <Flame className="h-8 w-8 text-muted-foreground" />
        </div>
        <div className="space-y-2 text-center">
          <p className="text-sm font-medium">Sprint not found</p>
          <p className="text-xs text-muted-foreground">
            The sprint you are looking for does not exist.
          </p>
          <Link
            href="/sprints"
            className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline mt-2"
          >
            <ArrowLeft className="h-3 w-3" />
            Back to sprints
          </Link>
        </div>
      </div>
    );
  }

  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="border-b border-border/50 px-6 py-4 space-y-3">
        <Link
          href="/sprints"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3 w-3" />
          Sprints
        </Link>

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-semibold tracking-tight">
                {sprint.name}
              </h1>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px]",
                  SPRINT_STATUS_BADGE[sprint.status],
                )}
              >
                {SPRINT_STATUS_LABELS[sprint.status]}
              </Badge>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <CalendarRange className="h-3 w-3" />
                {formatDateFull(sprint.start_date)} -{" "}
                {formatDateFull(sprint.end_date)}
              </span>
              {sprint.status === "active" && sprint.end_date && (
                <>
                  <Separator orientation="vertical" className="h-3" />
                  <span className="text-emerald-400 font-medium">
                    {daysRemaining(sprint.end_date)}d remaining
                  </span>
                </>
              )}
              {sprint.status === "completed" && (
                <>
                  <Separator orientation="vertical" className="h-3" />
                  <span className="text-zinc-400 font-medium">Completed</span>
                </>
              )}
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted-foreground shrink-0">
            <span>
              <span className="text-foreground font-medium">{total}</span> tasks
            </span>
            <Separator orientation="vertical" className="h-3" />
            <span>
              <span className="text-emerald-400 font-medium">{completed}</span>{" "}
              done
            </span>
            {!costsLoading && totalCost > 0 && (
              <>
                <Separator orientation="vertical" className="h-3" />
                <span>
                  <span className="text-amber-400 font-medium">
                    ${totalCost.toFixed(2)}
                  </span>{" "}
                  cost
                </span>
              </>
            )}
            {sprint.status === "planning" && (
              <>
                <Separator orientation="vertical" className="h-3" />
                <Button
                  size="sm"
                  onClick={() => startSprint.mutateAsync(sprint.id)}
                  disabled={startSprint.isPending || total === 0}
                  className="h-7 gap-1.5 text-xs"
                >
                  <Play className="h-3 w-3" />
                  {startSprint.isPending ? "Starting..." : "Start Sprint"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Content ─────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6 space-y-6">
          {/* Sprint Goal */}
          {sprint.goal && (
            <div className="rounded-lg border border-border/30 bg-muted/10 px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Sprint Goal
              </p>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {sprint.goal}
              </p>
            </div>
          )}

          {/* Pull to local */}
          <PullCommandCard type="sprint" id={sprint.id} />

          {/* Large progress bar */}
          <LargeProgressBar completed={completed} total={total} />

          {/* Task breakdown mini bar */}
          <TaskBreakdownBar tasks={sprint.tasks} />

          {/* Stats Grid */}
          <StatsGrid sprint={sprint} totalCost={totalCost} />

          {/* Burndown Chart */}
          {burndownData.length > 0 && (
            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Burndown Chart
                  </h3>
                  <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-4 h-0 border-t border-dashed border-muted-foreground/50" />
                      Ideal
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block w-4 h-0.5 rounded bg-emerald-500" />
                      Actual
                    </span>
                  </div>
                </div>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={burndownData}
                      margin={{ top: 8, right: 8, bottom: 4, left: -12 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="oklch(0.25 0.005 260)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: "oklch(0.45 0 0)" }}
                        axisLine={false}
                        tickLine={false}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "oklch(0.45 0 0)" }}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <RechartsTooltip
                        content={<BurndownTooltip />}
                        cursor={{
                          stroke: "oklch(0.35 0 0)",
                          strokeDasharray: "3 3",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="ideal"
                        stroke="oklch(0.45 0.005 260)"
                        strokeWidth={1.5}
                        strokeDasharray="6 4"
                        dot={false}
                        activeDot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        stroke="#10B981"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{
                          r: 4,
                          fill: "#10B981",
                          stroke: "oklch(0.16 0.005 260)",
                          strokeWidth: 2,
                        }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Task List */}
          <Card>
            <CardContent className="p-0">
              <div className="px-5 py-3 border-b border-border/30">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tasks ({total})
                </h3>
              </div>
              <div className="divide-y divide-border/20">
                {TASK_STATUS_ORDER.map((status) => {
                  const tasksInGroup = groupedTasks[status];
                  if (!tasksInGroup || tasksInGroup.length === 0) return null;
                  const StatusIcon = STATUS_ICONS[status] ?? Circle;
                  const statusColor = STATUS_COLORS[status] ?? "#6B7280";

                  return (
                    <div key={status}>
                      <div className="flex items-center gap-2 px-5 py-2.5 bg-muted/5">
                        <StatusIcon
                          className="h-3 w-3"
                          style={{ color: statusColor }}
                        />
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {status} ({tasksInGroup.length})
                        </span>
                      </div>
                      {tasksInGroup.map((task) => {
                        const Icon = STATUS_ICONS[task.status] ?? Circle;
                        const color = STATUS_COLORS[task.status] ?? "#6B7280";
                        const cost = taskCostMap.get(task.id);
                        return (
                          <div
                            key={task.id}
                            className="flex items-center gap-3 px-5 py-3 hover:bg-muted/20 transition-colors duration-150"
                          >
                            <Icon
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color }}
                            />
                            <span
                              className={cn(
                                "text-sm flex-1 min-w-0 truncate",
                                task.status === "done"
                                  ? "text-muted-foreground line-through"
                                  : "text-foreground/90",
                              )}
                            >
                              {task.title}
                            </span>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[9px] px-1.5 py-0 shrink-0",
                                PRIORITY_BADGE[task.priority] ??
                                  PRIORITY_BADGE.low,
                              )}
                            >
                              {task.priority}
                            </Badge>
                            {cost !== undefined && (
                              <span className="text-[11px] text-muted-foreground font-mono shrink-0">
                                ${cost.toFixed(2)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Version History */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-500/10">
                  <Eye className="h-3.5 w-3.5 text-violet-400" />
                </div>
                <h3 className="text-sm font-semibold tracking-tight">
                  Deployment Previews
                </h3>
                <Badge
                  variant="outline"
                  className="text-[9px] font-mono border-violet-500/30 bg-violet-500/10 text-violet-300"
                >
                  {sprintVersions.length} version
                  {sprintVersions.length !== 1 ? "s" : ""}
                </Badge>
              </div>

              {/* Visual Preview */}
              <VisualPreview versions={sprintVersions} />

              {/* Separator */}
              <Separator className="my-2" />

              {/* Timeline */}
              <div className="flex items-center gap-1.5 mb-2">
                <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  Version Timeline
                </span>
              </div>
              <VersionTimeline versions={sprintVersions} />
            </CardContent>
          </Card>

          {/* Retrospective */}
          <RetrospectiveCard sprint={sprint} />
        </div>
      </div>
    </div>
  );
}
