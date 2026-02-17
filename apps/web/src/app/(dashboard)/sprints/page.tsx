"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  OctagonAlert,
  Play,
  Plus,
  Target,
  TrendingUp,
  XCircle,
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
import { useProject } from "@/contexts/project-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "--";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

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
  if (!sprint.startDate || !sprint.endDate) return [];
  const totalTasks = sprint.tasks.length;
  const startDate = new Date(sprint.startDate);
  const endDate = new Date(sprint.endDate);
  const totalDays = Math.ceil(
    (endDate.getTime() - startDate.getTime()) / 86400000,
  );
  const doneTasks = sprint.tasks.filter((t) => t.status === "done").length;

  return Array.from({ length: totalDays + 1 }, (_, i) => {
    const ideal = totalTasks - (totalTasks * i) / totalDays;
    // Actual: starts slow, catches up (or doesn't for planning sprints)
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

// ─── Progress Ring ──────────────────────────────────────────────────────────

function ProgressRing({
  completed,
  total,
  size = 100,
  strokeWidth = 7,
}: {
  completed: number;
  total: number;
  size?: number;
  strokeWidth?: number;
}) {
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="oklch(0.25 0.005 260)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#10B981"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            size <= 80 ? "text-sm" : "text-xl",
            "font-bold tracking-tight",
          )}
        >
          {percentage}%
        </span>
        <span
          className={cn(
            size <= 80 ? "text-[8px]" : "text-[10px]",
            "text-muted-foreground",
          )}
        >
          {completed}/{total}
        </span>
      </div>
    </div>
  );
}

// ─── Task Status Breakdown Bar ──────────────────────────────────────────────

function TaskBreakdownBar({
  tasks,
  height = 6,
}: {
  tasks: SprintWithTasks["tasks"];
  height?: number;
}) {
  const breakdown = getTaskBreakdown(tasks);
  const total = tasks.length;
  if (total === 0) return null;

  const segments = [
    { key: "done", color: STATUS_COLORS.done },
    { key: "running", color: STATUS_COLORS.running },
    { key: "pending", color: STATUS_COLORS.pending },
    { key: "blocked", color: STATUS_COLORS.blocked },
    { key: "failed", color: STATUS_COLORS.failed },
  ].filter((s) => breakdown[s.key] > 0);

  return (
    <div
      className="w-full flex rounded-full overflow-hidden"
      style={{ height }}
    >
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
  );
}

// ─── Burndown Sparkline ─────────────────────────────────────────────────────

function BurndownSparkline({ sprint }: { sprint: SprintWithTasks }) {
  const data = useMemo(() => generateBurndown(sprint), [sprint]);

  return (
    <div className="h-10 w-28">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
        >
          <Line
            type="monotone"
            dataKey="ideal"
            stroke="oklch(0.45 0.005 260)"
            strokeWidth={1}
            strokeDasharray="3 3"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="#10B981"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Sprint Stats Row ───────────────────────────────────────────────────────

function SprintStatsRow({ sprint }: { sprint: SprintWithTasks }) {
  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;
  const remaining = total - completed;

  const startDate = new Date(sprint.startDate!);
  const now = new Date();
  const elapsedDays = Math.max(
    1,
    Math.ceil((now.getTime() - startDate.getTime()) / 86_400_000),
  );
  const velocity =
    sprint.status === "completed"
      ? (
          total /
          Math.ceil(
            (new Date(sprint.endDate!).getTime() - startDate.getTime()) /
              86_400_000,
          )
        ).toFixed(1)
      : (completed / elapsedDays).toFixed(1);

  const estimatedDaysLeft =
    Number(velocity) > 0 ? Math.ceil(remaining / Number(velocity)) : null;

  const stats = [
    {
      label: "Completed",
      value: completed.toString(),
      icon: CheckCircle2,
      color: "text-emerald-400",
    },
    {
      label: "Remaining",
      value: remaining.toString(),
      icon: Clock,
      color: "text-muted-foreground",
    },
    {
      label: "Velocity",
      value: `${velocity}/day`,
      icon: TrendingUp,
      color: "text-blue-400",
    },
    {
      label: "Est. Complete",
      value: estimatedDaysLeft !== null ? `${estimatedDaysLeft}d` : "--",
      icon: Target,
      color: "text-amber-400",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="rounded-lg border border-border/30 bg-muted/20 px-3 py-2.5"
          >
            <div className="flex items-center gap-1.5 mb-1">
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

// ─── Sprint Detail (expanded) ───────────────────────────────────────────────

function SprintDetail({ sprint }: { sprint: SprintWithTasks }) {
  const burndownData = useMemo(() => generateBurndown(sprint), [sprint]);
  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Group and sort tasks by status order
  const sortedTasks = useMemo(() => {
    return [...sprint.tasks].sort((a, b) => {
      const aIdx = TASK_STATUS_ORDER.indexOf(a.status);
      const bIdx = TASK_STATUS_ORDER.indexOf(b.status);
      return (aIdx === -1 ? 99 : aIdx) - (bIdx === -1 ? 99 : bIdx);
    });
  }, [sprint.tasks]);

  // Group tasks by status
  const groupedTasks = useMemo(() => {
    const groups: Record<string, typeof sprint.tasks> = {};
    for (const task of sortedTasks) {
      const status = task.status;
      if (!groups[status]) groups[status] = [];
      groups[status].push(task);
    }
    return groups;
  }, [sortedTasks]);

  return (
    <div className="space-y-5 pt-1 animate-fade-in">
      {/* Sprint Header with Progress Ring */}
      <div className="flex items-start gap-3 md:gap-5">
        <div className="hidden md:block">
          <ProgressRing completed={completed} total={total} />
        </div>
        <div className="md:hidden">
          <ProgressRing
            completed={completed}
            total={total}
            size={72}
            strokeWidth={5}
          />
        </div>
        <div className="flex-1 min-w-0 space-y-2 pt-1">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold tracking-tight">
                {sprint.name}
              </h3>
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
            {sprint.goal && (
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {sprint.goal}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <CalendarRange className="h-3 w-3" />
              {formatDateFull(sprint.startDate)} -{" "}
              {formatDateFull(sprint.endDate)}
            </span>
            {sprint.status === "active" && sprint.endDate && (
              <span className="text-emerald-400 font-medium">
                {daysRemaining(sprint.endDate)}d remaining
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground/80">
            <span className="text-foreground font-medium">{completed}</span> of{" "}
            <span className="text-foreground font-medium">{total}</span> tasks
            complete
          </p>
        </div>
      </div>

      {/* Stats Row */}
      <SprintStatsRow sprint={sprint} />

      {/* Burndown Chart - desktop: full chart, mobile: simple progress bar */}
      {sprint.startDate && sprint.endDate && (
        <>
          {/* Desktop burndown chart */}
          <div className="hidden md:block rounded-lg border border-border/30 bg-muted/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Burndown Chart
              </h4>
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
            <div className="h-[200px] w-full">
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
          </div>

          {/* Mobile: simple progress bar instead of burndown chart */}
          <div className="md:hidden rounded-lg border border-border/30 bg-muted/10 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Progress
              </h4>
              <span
                className={cn(
                  "text-xs font-medium",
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
            <TaskBreakdownBar tasks={sprint.tasks} height={8} />
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>
                {completed} of {total} tasks done
              </span>
              {sprint.status === "active" && sprint.endDate && (
                <span className="text-emerald-400 font-medium">
                  {daysRemaining(sprint.endDate)}d remaining
                </span>
              )}
            </div>
          </div>
        </>
      )}

      {/* Task List */}
      <div className="rounded-lg border border-border/30 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border/30 bg-muted/10">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Tasks ({total})
          </h4>
        </div>
        <div className="divide-y divide-border/20">
          {TASK_STATUS_ORDER.map((status) => {
            const tasksInGroup = groupedTasks[status];
            if (!tasksInGroup || tasksInGroup.length === 0) return null;
            const StatusIcon = STATUS_ICONS[status] ?? Circle;
            const statusColor = STATUS_COLORS[status] ?? "#6B7280";

            return (
              <div key={status}>
                {/* Status group header */}
                <div className="flex items-center gap-2 px-4 py-2 bg-muted/5">
                  <StatusIcon
                    className="h-3 w-3"
                    style={{ color: statusColor }}
                  />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {status} ({tasksInGroup.length})
                  </span>
                </div>
                {/* Tasks */}
                {tasksInGroup.map((task) => {
                  const Icon = STATUS_ICONS[task.status] ?? Circle;
                  const color = STATUS_COLORS[task.status] ?? "#6B7280";
                  return (
                    <div
                      key={task.id}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/20 transition-colors duration-150"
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
                          PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.low,
                        )}
                      >
                        {task.priority}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Sprint Card ────────────────────────────────────────────────────────────

function SprintCardItem({
  sprint,
  isExpanded,
  onToggle,
}: {
  sprint: SprintWithTasks;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const breakdown = getTaskBreakdown(sprint.tasks);
  const total = sprint.tasks.length;
  const completed = breakdown.done;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Card
      className={cn(
        "transition-all duration-200",
        isExpanded
          ? "border-border/80 shadow-md"
          : "hover:border-border/60 hover:shadow-sm",
      )}
    >
      <CardContent className="p-0">
        {/* Card header — always visible, clickable */}
        <button
          onClick={onToggle}
          className="w-full text-left px-3 py-3 md:px-5 md:py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
        >
          <div className="flex items-start gap-4">
            {/* Expand chevron */}
            <div className="mt-0.5 shrink-0 text-muted-foreground/50">
              {isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </div>

            {/* Main content */}
            <div className="flex-1 min-w-0 space-y-3">
              {/* Top row: name + status badge */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <h3 className="text-sm font-semibold truncate">
                    {sprint.name}
                  </h3>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] shrink-0",
                      SPRINT_STATUS_BADGE[sprint.status],
                    )}
                  >
                    {SPRINT_STATUS_LABELS[sprint.status]}
                  </Badge>
                </div>
                {/* Sparkline for active sprints */}
                {sprint.status === "active" &&
                  sprint.startDate &&
                  sprint.endDate && (
                    <div className="hidden sm:block shrink-0">
                      <BurndownSparkline sprint={sprint} />
                    </div>
                  )}
              </div>

              {/* Sprint goal */}
              {sprint.goal && (
                <p className="text-xs text-muted-foreground line-clamp-1 leading-relaxed">
                  {sprint.goal}
                </p>
              )}

              {/* Progress bar + percentage */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">
                    {completed} of {total} tasks
                  </span>
                  <span
                    className={cn(
                      "font-medium",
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
                <TaskBreakdownBar tasks={sprint.tasks} height={5} />
              </div>

              {/* Bottom row: date range + breakdown counts + days remaining */}
              <div className="flex items-center gap-3 flex-wrap text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <CalendarRange className="h-3 w-3" />
                  {formatDate(sprint.startDate)} - {formatDate(sprint.endDate)}
                </span>
                <Separator orientation="vertical" className="h-3" />
                {/* Mini status counts */}
                <div className="flex items-center gap-2">
                  {breakdown.done > 0 && (
                    <span className="flex items-center gap-0.5">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS.done }}
                      />
                      {breakdown.done}
                    </span>
                  )}
                  {breakdown.running > 0 && (
                    <span className="flex items-center gap-0.5">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS.running }}
                      />
                      {breakdown.running}
                    </span>
                  )}
                  {breakdown.pending > 0 && (
                    <span className="flex items-center gap-0.5">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS.pending }}
                      />
                      {breakdown.pending}
                    </span>
                  )}
                  {breakdown.blocked > 0 && (
                    <span className="flex items-center gap-0.5">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS.blocked }}
                      />
                      {breakdown.blocked}
                    </span>
                  )}
                  {breakdown.failed > 0 && (
                    <span className="flex items-center gap-0.5">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS.failed }}
                      />
                      {breakdown.failed}
                    </span>
                  )}
                </div>
                {sprint.status === "active" && sprint.endDate && (
                  <>
                    <Separator orientation="vertical" className="h-3" />
                    <span className="text-emerald-400 font-medium">
                      {daysRemaining(sprint.endDate)}d left
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </button>

        {/* Expanded detail section */}
        {isExpanded && (
          <>
            <Separator className="opacity-30" />
            <div className="px-3 py-4 md:px-5 md:py-5 space-y-4">
              <SprintDetail sprint={sprint} />
              <div className="flex items-center gap-2 pt-1">
                <Link href={`/sprints/${sprint.id}`}>
                  <Button variant="outline" size="sm" className="h-7 text-xs">
                    View Details
                  </Button>
                </Link>
                {sprint.status === "planning" && (
                  <SprintStartButton
                    sprintId={sprint.id}
                    taskCount={sprint.tasks.length}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Start Sprint Button ────────────────────────────────────────────────────

function SprintStartButton({
  sprintId,
  taskCount,
}: {
  sprintId: string;
  taskCount: number;
}) {
  const { currentProject } = useProject();
  const startSprint = useStartSprint(currentProject?.id ?? "");

  return (
    <Button
      size="sm"
      onClick={(e) => {
        e.stopPropagation();
        startSprint.mutateAsync(sprintId);
      }}
      disabled={startSprint.isPending || taskCount === 0}
      className="h-7 gap-1.5 text-xs"
    >
      <Play className="h-3 w-3" />
      {startSprint.isPending ? "Starting..." : "Start Sprint"}
    </Button>
  );
}

// ─── Loading Skeleton ───────────────────────────────────────────────────────

function SprintsSkeleton() {
  return (
    <div className="space-y-4 p-6">
      {Array.from({ length: 3 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
            <Skeleton className="h-3 w-80" />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-10" />
              </div>
              <Skeleton className="h-[5px] w-full rounded-full" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function SprintsPage() {
  const { workspaces, workspacesLoading: wsLoading } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const { sprints, sprintsLoading } = useGetSprints(projectId);

  const [filterStatus, setFilterStatus] = useState<SprintStatus | "all">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loading = wsLoading || sprintsLoading;

  // Filter sprints
  const filtered = useMemo(() => {
    if (filterStatus === "all") return sprints;
    return sprints.filter((s) => s.status === filterStatus);
  }, [sprints, filterStatus]);

  // Group by status for display
  const grouped = useMemo(() => {
    const map: Record<SprintStatus, SprintWithTasks[]> = {
      active: [],
      planning: [],
      completed: [],
    };
    for (const sprint of filtered) {
      if (map[sprint.status]) {
        map[sprint.status].push(sprint);
      }
    }
    return map;
  }, [filtered]);

  // Summary stats
  const summaryStats = useMemo(() => {
    const totalTasks = sprints.reduce((sum, s) => sum + s.tasks.length, 0);
    const doneTasks = sprints.reduce(
      (sum, s) => sum + s.tasks.filter((t) => t.status === "done").length,
      0,
    );
    const activeSprints = sprints.filter((s) => s.status === "active").length;
    return {
      totalTasks,
      doneTasks,
      activeSprints,
      totalSprints: sprints.length,
    };
  }, [sprints]);

  if (!currentWorkspace && !wsLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">
          Select a workspace to view sprints
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="border-b border-border/50 px-4 py-2 md:px-6 md:py-3 space-y-2 md:space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg md:text-xl font-semibold text-foreground">
              Sprints
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/sprints/new"
              className="flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Plus className="h-3.5 w-3.5" />
              New Sprint
            </Link>
            {!loading && (
              <div className="hidden sm:flex items-center gap-4 text-[11px] text-muted-foreground">
                <span>
                  <span className="text-foreground font-medium">
                    {summaryStats.totalSprints}
                  </span>{" "}
                  sprints
                </span>
                <Separator orientation="vertical" className="h-3" />
                <span>
                  <span className="text-foreground font-medium">
                    {summaryStats.activeSprints}
                  </span>{" "}
                  active
                </span>
                <Separator orientation="vertical" className="h-3" />
                <span>
                  <span className="text-emerald-400 font-medium">
                    {summaryStats.doneTasks}
                  </span>
                  /{summaryStats.totalTasks} tasks done
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1.5">
          {(
            [
              { key: "all" as const, label: "All" },
              { key: "active" as const, label: "Active" },
              { key: "planning" as const, label: "Planning" },
              { key: "completed" as const, label: "Completed" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setFilterStatus(key)}
              className={cn(
                "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150",
                filterStatus === key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
              )}
            >
              {label}
              {key !== "all" && !loading && (
                <span
                  className={cn(
                    "ml-1.5 text-[10px]",
                    filterStatus === key
                      ? "text-primary-foreground/70"
                      : "text-muted-foreground/60",
                  )}
                >
                  {sprints.filter((s) => s.status === key).length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <SprintsSkeleton />
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center space-y-4 p-6">
            <div className="rounded-full bg-muted p-4">
              <CalendarRange className="h-8 w-8 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {sprints.length === 0
                  ? "No sprints yet"
                  : "No sprints match the current filter"}
              </p>
              <p className="text-xs text-muted-foreground">
                {sprints.length === 0
                  ? "Create your first sprint to start tracking progress."
                  : "Try selecting a different filter above."}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 md:p-6 space-y-6 md:space-y-8">
            {(["active", "planning", "completed"] as SprintStatus[]).map(
              (status) => {
                const group = grouped[status];
                if (group.length === 0) return null;
                return (
                  <section key={status} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{
                          backgroundColor:
                            status === "active"
                              ? "#10B981"
                              : status === "planning"
                                ? "#3B82F6"
                                : "#6B7280",
                        }}
                      />
                      <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/70">
                        {SPRINT_STATUS_LABELS[status]} ({group.length})
                      </h2>
                    </div>
                    <div className="space-y-3 stagger-list">
                      {group.map((sprint) => (
                        <SprintCardItem
                          key={sprint.id}
                          sprint={sprint}
                          isExpanded={expandedId === sprint.id}
                          onToggle={() =>
                            setExpandedId(
                              expandedId === sprint.id ? null : sprint.id,
                            )
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              },
            )}
          </div>
        )}
      </div>
    </div>
  );
}
