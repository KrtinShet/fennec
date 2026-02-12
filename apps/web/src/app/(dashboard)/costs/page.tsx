"use client";

import { useState, useMemo } from "react";
import {
  DollarSign,
  TrendingUp,
  Activity,
  Cpu,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import { useGetCosts } from "@/api/cost";
import { getRunningTasks } from "@/api/mock/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CostPeriod } from "@/types/cost";

// ─── Constants ───────────────────────────────────────────────────────────────

const PERIODS: { value: CostPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

const CHART_COLORS = {
  worker: "#5B8DEF",
  brain: "#2DD4BF",
  total: "#C4C4C4",
  budgetOk: "#10B981",
  budgetWarn: "#F59E0B",
  budgetDanger: "#EF4444",
} as const;

const MODEL_BADGE_STYLES: Record<
  string,
  { bg: string; text: string; border: string; label: string }
> = {
  "claude-opus-4-6": {
    bg: "bg-blue-500/15",
    text: "text-blue-300",
    border: "border-blue-500/30",
    label: "Opus",
  },
  "claude-sonnet-4-5-20250929": {
    bg: "bg-emerald-500/15",
    text: "text-emerald-300",
    border: "border-emerald-500/30",
    label: "Sonnet",
  },
  o3: {
    bg: "bg-purple-500/15",
    text: "text-purple-300",
    border: "border-purple-500/30",
    label: "o3",
  },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getBudgetColor(percent: number): string {
  if (percent >= 80) return CHART_COLORS.budgetDanger;
  if (percent >= 50) return CHART_COLORS.budgetWarn;
  return CHART_COLORS.budgetOk;
}

function getModelBadge(model: string) {
  return (
    MODEL_BADGE_STYLES[model] ?? {
      bg: "bg-zinc-500/15",
      text: "text-zinc-300",
      border: "border-zinc-500/30",
      label: model,
    }
  );
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function CostsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-9 w-64 rounded-lg" />
      </div>

      {/* Summary cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Chart skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-4 flex flex-col items-center">
            <Skeleton className="h-5 w-28 self-start" />
            <Skeleton className="h-40 w-40 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </CardContent>
        </Card>
      </div>

      {/* Bottom row skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardContent className="p-6 space-y-3">
            <Skeleton className="h-5 w-28" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-4 flex flex-col items-center">
            <Skeleton className="h-5 w-32 self-start" />
            <Skeleton className="h-48 w-48 rounded-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ─── Custom Tooltip ──────────────────────────────────────────────────────────

function SpendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; dataKey: string; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  const worker = payload.find((p) => p.dataKey === "worker_usd");
  const brain = payload.find((p) => p.dataKey === "brain_usd");
  const total = (worker?.value ?? 0) + (brain?.value ?? 0);

  return (
    <div className="rounded-lg border border-border/50 bg-card px-3.5 py-2.5 shadow-xl backdrop-blur-sm">
      <p className="text-[11px] text-muted-foreground font-medium mb-2">
        {label ? formatDateShort(label) : ""}
      </p>
      <div className="space-y-1">
        {worker && (
          <div className="flex items-center justify-between gap-6 text-xs">
            <div className="flex items-center gap-1.5">
              <div
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: CHART_COLORS.worker }}
              />
              <span className="text-muted-foreground">Worker</span>
            </div>
            <span className="font-mono font-medium">
              {formatCurrency(worker.value)}
            </span>
          </div>
        )}
        {brain && (
          <div className="flex items-center justify-between gap-6 text-xs">
            <div className="flex items-center gap-1.5">
              <div
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: CHART_COLORS.brain }}
              />
              <span className="text-muted-foreground">Brain</span>
            </div>
            <span className="font-mono font-medium">
              {formatCurrency(brain.value)}
            </span>
          </div>
        )}
        <div className="border-t border-border/40 pt-1 mt-1 flex items-center justify-between gap-6 text-xs">
          <span className="text-muted-foreground font-medium">Total</span>
          <span className="font-mono font-semibold">
            {formatCurrency(total)}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─── Budget Gauge (SVG Ring) ─────────────────────────────────────────────────

function BudgetGauge({ spent, limit }: { spent: number; limit: number }) {
  const percent = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const color = getBudgetColor(percent);

  const size = 160;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        {/* Background ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="oklch(0.25 0.005 260)"
          strokeWidth={strokeWidth}
        />
        {/* Progress ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-1000 ease-out"
          style={{ filter: `drop-shadow(0 0 6px ${color}40)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tracking-tight tabular-nums">
          {Math.round(percent)}%
        </span>
        <span className="text-[11px] text-muted-foreground mt-0.5">
          {formatCurrency(spent)}
        </span>
        <span className="text-[10px] text-muted-foreground/60">
          of {formatCurrency(limit)}
        </span>
      </div>
    </div>
  );
}

// ─── Summary Metric Card ─────────────────────────────────────────────────────

function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  iconBg,
  trend,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: typeof DollarSign;
  iconBg: string;
  trend?: { direction: "up" | "down"; text: string };
}) {
  return (
    <Card className="group hover:border-border transition-colors duration-200">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              {label}
            </p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {value}
            </p>
            {trend && (
              <div className="flex items-center gap-1">
                {trend.direction === "up" ? (
                  <ArrowUpRight className="h-3 w-3 text-red-400" />
                ) : (
                  <ArrowDownRight className="h-3 w-3 text-emerald-400" />
                )}
                <span
                  className={cn(
                    "text-[11px] font-medium",
                    trend.direction === "up"
                      ? "text-red-400"
                      : "text-emerald-400",
                  )}
                >
                  {trend.text}
                </span>
              </div>
            )}
            {subtext && !trend && (
              <p className="text-[11px] text-muted-foreground">{subtext}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg",
              iconBg,
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function CostsPage() {
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const [period, setPeriod] = useState<CostPeriod>("30d");

  const workspaceId = currentWorkspace?.id ?? "";
  const {
    summary,
    timeSeries,
    taskCosts,
    budgetLimit,
    costsLoading: loading,
  } = useGetCosts(projectId);

  // Compute active workers count
  const activeWorkers = useMemo(() => {
    if (!workspaceId) return 0;
    return getRunningTasks(workspaceId).length;
  }, [workspaceId]);

  // Compute spend trend (today vs yesterday)
  const spendTrend = useMemo(() => {
    if (timeSeries.length < 2) return null;
    const today = timeSeries[timeSeries.length - 1].total_usd;
    const yesterday = timeSeries[timeSeries.length - 2].total_usd;
    const diff = today - yesterday;
    const pct = yesterday > 0 ? Math.abs((diff / yesterday) * 100) : 0;
    return {
      direction: diff >= 0 ? ("up" as const) : ("down" as const),
      text: `${pct.toFixed(1)}% vs yesterday`,
    };
  }, [timeSeries]);

  // Format time series for chart with short date labels
  const chartData = useMemo(() => {
    return timeSeries.map((point) => ({
      ...point,
      label: formatDateShort(point.date),
    }));
  }, [timeSeries]);

  // Sorted task costs (descending by cost)
  const sortedTaskCosts = useMemo(() => {
    return [...taskCosts].sort((a, b) => b.cost_usd - a.cost_usd);
  }, [taskCosts]);

  // Max task cost for relative bar widths
  const maxTaskCost = useMemo(() => {
    if (sortedTaskCosts.length === 0) return 1;
    return sortedTaskCosts[0].cost_usd;
  }, [sortedTaskCosts]);

  // Pie chart data
  const pieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Worker", value: summary.worker_usd, color: CHART_COLORS.worker },
      { name: "Brain", value: summary.brain_usd, color: CHART_COLORS.brain },
    ];
  }, [summary]);

  // Budget used percentage
  const budgetPercent = useMemo(() => {
    if (!summary || budgetLimit <= 0) return 0;
    return Math.round((summary.total_usd / budgetLimit) * 100);
  }, [summary, budgetLimit]);

  // Cost per task
  const costPerTask = useMemo(() => {
    if (!summary || summary.task_count === 0) return 0;
    return summary.total_usd / summary.task_count;
  }, [summary]);

  // ── No workspace selected ──────────────────────────────────────────────────

  if (!currentWorkspace) {
    return (
      <div className="flex items-center justify-center h-full animate-fade-in">
        <div className="text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/30 ring-4 ring-muted/10 mx-auto">
            <DollarSign className="h-6 w-6 text-muted-foreground/30" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              Select a workspace
            </p>
            <p className="text-xs text-muted-foreground/60 mt-0.5">
              to view cost intelligence
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Loading state ──────────────────────────────────────────────────────────

  if (loading) {
    return <CostsSkeleton />;
  }

  // ── Loaded ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">
              Cost Intelligence
            </h1>
          </div>

          {/* Period selector */}
          <div className="flex gap-1 rounded-lg border border-border/50 p-1 bg-background">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={cn(
                  "px-3 py-1.5 text-[11px] font-medium rounded-lg transition-all",
                  period === p.value
                    ? "bg-zinc-700 text-zinc-100 shadow-sm"
                    : "hover:bg-muted text-muted-foreground",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Summary Cards ───────────────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Total Spend"
            value={formatCurrency(summary?.total_usd ?? 0)}
            icon={DollarSign}
            iconBg="bg-blue-500/10 text-blue-400"
            trend={spendTrend ?? undefined}
          />
          <MetricCard
            label="Budget Used"
            value={`${budgetPercent}%`}
            subtext={`${formatCurrency(summary?.total_usd ?? 0)} of ${formatCurrency(budgetLimit)}`}
            icon={TrendingUp}
            iconBg={cn(
              budgetPercent >= 80
                ? "bg-red-500/10 text-red-400"
                : budgetPercent >= 50
                  ? "bg-amber-500/10 text-amber-400"
                  : "bg-emerald-500/10 text-emerald-400",
            )}
          />
          <MetricCard
            label="Cost per Task"
            value={formatCurrency(costPerTask)}
            subtext={`${summary?.task_count ?? 0} tasks completed`}
            icon={Cpu}
            iconBg="bg-teal-500/10 text-teal-400"
          />
          <MetricCard
            label="Active Workers"
            value={String(activeWorkers)}
            subtext={
              activeWorkers > 0 ? "agents running now" : "all agents idle"
            }
            icon={Activity}
            iconBg="bg-purple-500/10 text-purple-400"
          />
        </div>

        {/* ── Spend Over Time + Budget Gauge ──────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Area chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                Spend Over Time
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="gradWorker"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={CHART_COLORS.worker}
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="100%"
                          stopColor={CHART_COLORS.worker}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                      <linearGradient
                        id="gradBrain"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={CHART_COLORS.brain}
                          stopOpacity={0.25}
                        />
                        <stop
                          offset="100%"
                          stopColor={CHART_COLORS.brain}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="oklch(0.3 0.005 260)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatDateShort}
                      tick={{ fontSize: 10, fill: "oklch(0.6 0 0)" }}
                      tickLine={false}
                      axisLine={{ stroke: "oklch(0.3 0.005 260)" }}
                      interval="preserveStartEnd"
                      minTickGap={40}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "oklch(0.6 0 0)" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v: number) => `$${v}`}
                      width={48}
                    />
                    <RechartsTooltip
                      content={<SpendTooltip />}
                      cursor={{
                        stroke: "oklch(0.4 0 0)",
                        strokeDasharray: "4 4",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="worker_usd"
                      stackId="1"
                      stroke={CHART_COLORS.worker}
                      strokeWidth={2}
                      fill="url(#gradWorker)"
                      animationDuration={1200}
                    />
                    <Area
                      type="monotone"
                      dataKey="brain_usd"
                      stackId="1"
                      stroke={CHART_COLORS.brain}
                      strokeWidth={2}
                      fill="url(#gradBrain)"
                      animationDuration={1200}
                      animationBegin={200}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex items-center gap-5 mt-3 px-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <div
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: CHART_COLORS.worker }}
                  />
                  Worker
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <div
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: CHART_COLORS.brain }}
                  />
                  Brain
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Budget Gauge */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                Budget
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center pt-4">
              <BudgetGauge
                spent={summary?.total_usd ?? 0}
                limit={budgetLimit}
              />
              <div className="mt-4 w-full space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Remaining</span>
                  <span className="font-mono font-medium">
                    {formatCurrency(
                      Math.max(0, budgetLimit - (summary?.total_usd ?? 0)),
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Daily avg</span>
                  <span className="font-mono font-medium">
                    {formatCurrency(
                      timeSeries.length > 0
                        ? (summary?.total_usd ?? 0) / timeSeries.length
                        : 0,
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Est. days left</span>
                  <span className="font-mono font-medium">
                    {(() => {
                      const dailyAvg =
                        timeSeries.length > 0
                          ? (summary?.total_usd ?? 0) / timeSeries.length
                          : 0;
                      if (dailyAvg <= 0) return "--";
                      const remaining = Math.max(
                        0,
                        budgetLimit - (summary?.total_usd ?? 0),
                      );
                      return `${Math.floor(remaining / dailyAvg)}d`;
                    })()}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Cost by Task Table + Cost Breakdown ─────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Task costs table */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                Cost by Task
              </CardTitle>
            </CardHeader>
            <CardContent>
              {sortedTaskCosts.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-sm text-muted-foreground">
                    No task cost data available.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {/* Table header */}
                  <div className="grid grid-cols-[1fr_auto_auto] gap-4 px-3 py-2 text-[10px] font-medium text-muted-foreground/70 uppercase tracking-wider">
                    <span>Task</span>
                    <span className="w-16 text-center">Model</span>
                    <span className="w-20 text-right">Cost</span>
                  </div>

                  {/* Table rows */}
                  {sortedTaskCosts.map((task) => {
                    const badge = getModelBadge(task.model);
                    const barWidth =
                      maxTaskCost > 0 ? (task.cost_usd / maxTaskCost) * 100 : 0;

                    return (
                      <div
                        key={task.taskId}
                        className="group relative grid grid-cols-[1fr_auto_auto] gap-4 items-center px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors"
                      >
                        {/* Relative cost bar (background) */}
                        <div
                          className="absolute inset-y-0 left-0 rounded-lg opacity-[0.06] transition-opacity group-hover:opacity-[0.1]"
                          style={{
                            width: `${barWidth}%`,
                            backgroundColor: CHART_COLORS.worker,
                          }}
                        />

                        {/* Task title */}
                        <span className="relative text-xs font-medium truncate">
                          {task.taskTitle}
                        </span>

                        {/* Model badge */}
                        <span
                          className={cn(
                            "relative w-16 text-center inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-[10px] font-semibold",
                            badge.bg,
                            badge.text,
                            badge.border,
                          )}
                        >
                          {badge.label}
                        </span>

                        {/* Cost */}
                        <span className="relative w-20 text-right text-xs font-mono font-medium tabular-nums">
                          {formatCurrency(task.cost_usd)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cost Breakdown donut */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                Cost Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center pt-2">
              {summary && (summary.worker_usd > 0 || summary.brain_usd > 0) ? (
                <>
                  <div className="relative h-52 w-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="none"
                          animationDuration={1000}
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const d = payload[0];
                            return (
                              <div className="rounded-lg border border-border/50 bg-card px-3 py-2 shadow-lg text-xs">
                                <span className="font-medium">{d.name}</span>
                                <span className="ml-2 font-mono">
                                  {formatCurrency(d.value as number)}
                                </span>
                              </div>
                            );
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    {/* Center label */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-lg font-bold tracking-tight tabular-nums">
                        {formatCurrency(summary.total_usd)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        total
                      </span>
                    </div>
                  </div>

                  {/* Legend with percentages */}
                  <div className="w-full space-y-2.5 mt-4">
                    {pieData.map((entry) => {
                      const pct =
                        summary.total_usd > 0
                          ? ((entry.value / summary.total_usd) * 100).toFixed(1)
                          : "0.0";
                      return (
                        <div
                          key={entry.name}
                          className="flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className="h-2.5 w-2.5 rounded-sm"
                              style={{ backgroundColor: entry.color }}
                            />
                            <span className="text-muted-foreground">
                              {entry.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-medium tabular-nums">
                              {formatCurrency(entry.value)}
                            </span>
                            <span className="text-muted-foreground/60 font-mono tabular-nums w-12 text-right">
                              {pct}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center py-12">
                  <p className="text-sm text-muted-foreground">
                    No cost data available.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
