"use client";

import { useState, useMemo, useCallback } from "react";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Activity,
  Cpu,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  BarChart3,
  PieChart as PieChartIcon,
  List,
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
import {
  useGetCosts,
  useGetWorkspaceCosts,
  useGetCostByModel,
  useGetCostTimeSeries,
} from "@/api/cost";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CostPeriod, CostGroupBy } from "@/types/cost";
import { BudgetSettings } from "@/components/cost/budget-settings";

// ─── Constants ───────────────────────────────────────────────────────────────

const PERIODS: { value: CostPeriod; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All time" },
];

const GRANULARITY: { value: CostGroupBy; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];

const CHART_COLORS = {
  worker: "#5B8DEF",
  brain: "#2DD4BF",
  budgetOk: "#10B981",
  budgetWarn: "#F59E0B",
  budgetDanger: "#EF4444",
} as const;

const MODEL_COLORS: Record<string, string> = {
  "claude-opus-4-6": "#5B8DEF",
  "claude-sonnet-4-5-20250929": "#2DD4BF",
  o3: "#A78BFA",
  unknown: "#71717A",
};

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

type BreakdownTab = "project" | "model" | "thread";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

function formatDateShort(dateStr: string): string {
  const d = new Date(dateStr);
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

function getModelColor(model: string): string {
  return MODEL_COLORS[model] ?? "#71717A";
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function periodToTimeRange(period: CostPeriod): { from?: string; to?: string } {
  if (period === "all") return {};
  const now = new Date();
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const from = new Date(now.getTime() - days * 86_400_000);
  return { from: from.toISOString() };
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function CostsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-64 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-28" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Spend Tooltip ───────────────────────────────────────────────────────────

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
  const total = payload.find((p) => p.dataKey === "total_usd");

  return (
    <div className="rounded-lg border border-border/50 bg-card px-3.5 py-2.5 shadow-xl backdrop-blur-sm">
      <p className="text-[11px] text-muted-foreground font-medium mb-1">
        {label ? formatDateShort(label) : ""}
      </p>
      {total && (
        <span className="text-xs font-mono font-semibold">
          {formatCurrency(total.value)}
        </span>
      )}
    </div>
  );
}

// ─── Budget Gauge ────────────────────────────────────────────────────────────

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

// ─── Metric Card ─────────────────────────────────────────────────────────────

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

// ─── Trend Card ──────────────────────────────────────────────────────────────

function TrendCard({
  label,
  current,
  previous,
}: {
  label: string;
  current: number;
  previous: number;
}) {
  const diff = current - previous;
  const pctChange =
    previous > 0 ? Math.abs((diff / previous) * 100) : current > 0 ? 100 : 0;
  const isUp = diff > 0;

  return (
    <div className="flex items-center justify-between py-2.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono font-medium tabular-nums">
          {formatCurrency(current)}
        </span>
        {previous > 0 && (
          <div
            className={cn(
              "flex items-center gap-0.5 text-[10px] font-medium",
              isUp ? "text-red-400" : "text-emerald-400",
            )}
          >
            {isUp ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : (
              <ArrowDownRight className="h-3 w-3" />
            )}
            {pctChange.toFixed(1)}%
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function CostsPage() {
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const workspaceId = currentWorkspace?.id ?? "";

  const [period, setPeriod] = useState<CostPeriod>("30d");
  const [granularity, setGranularity] = useState<CostGroupBy>("day");
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>("model");

  const timeRange = useMemo(() => periodToTimeRange(period), [period]);

  const {
    summary,
    timeSeries,
    taskCosts,
    budgetLimit,
    costsLoading: loading,
  } = useGetCosts(projectId);
  const { workspaceCosts } = useGetWorkspaceCosts(workspaceId, timeRange);
  const { costByModel } = useGetCostByModel(workspaceId, timeRange);
  const { costTimeSeries } = useGetCostTimeSeries(
    workspaceId,
    granularity,
    timeRange,
  );

  // Previous period for trends
  const prevTimeRange = useMemo(() => {
    if (period === "all") return {};
    const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
    const now = new Date();
    const to = new Date(now.getTime() - days * 86_400_000);
    const from = new Date(to.getTime() - days * 86_400_000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [period]);

  const { workspaceCosts: prevWorkspaceCosts } = useGetWorkspaceCosts(
    workspaceId,
    prevTimeRange,
  );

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

  const chartData = useMemo(
    () => timeSeries.map((p) => ({ ...p, label: formatDateShort(p.date) })),
    [timeSeries],
  );

  const wsChartData = useMemo(
    () =>
      costTimeSeries.map((p) => ({ ...p, label: formatDateShort(p.period) })),
    [costTimeSeries],
  );

  const sortedTaskCosts = useMemo(
    () => [...taskCosts].sort((a, b) => b.cost_usd - a.cost_usd),
    [taskCosts],
  );
  const maxTaskCost = useMemo(
    () => (sortedTaskCosts.length === 0 ? 1 : sortedTaskCosts[0].cost_usd),
    [sortedTaskCosts],
  );

  const pieData = useMemo(() => {
    if (!summary) return [];
    return [
      { name: "Worker", value: summary.worker_usd, color: CHART_COLORS.worker },
      { name: "Brain", value: summary.brain_usd, color: CHART_COLORS.brain },
    ];
  }, [summary]);

  const modelPieData = useMemo(() => {
    return costByModel.map((entry) => ({
      name:
        entry.model === "unknown"
          ? "Unknown"
          : getModelBadge(entry.model).label,
      value: entry.total_usd,
      color: getModelColor(entry.model),
      input_tokens: entry.input_tokens,
      output_tokens: entry.output_tokens,
    }));
  }, [costByModel]);

  const budgetPercent = useMemo(() => {
    if (!summary || budgetLimit <= 0) return 0;
    return Math.round((summary.total_usd / budgetLimit) * 100);
  }, [summary, budgetLimit]);

  const costPerTask = useMemo(() => {
    if (!summary || summary.task_count === 0) return 0;
    return summary.total_usd / summary.task_count;
  }, [summary]);

  const handleExportCsv = useCallback(() => {
    const rows = [
      ["Date", "Type", "Model", "Cost (USD)", "Task ID", "Task Title"],
      ...sortedTaskCosts.map((t) => [
        new Date().toISOString().slice(0, 10),
        "worker",
        t.model,
        t.cost_usd.toFixed(4),
        t.taskId,
        `"${t.taskTitle?.replace(/"/g, '""') ?? ""}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentWorkspace?.name ?? "workspace"}-costs-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [sortedTaskCosts, currentWorkspace, period]);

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

  if (loading) return <CostsSkeleton />;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-foreground">
            Cost Intelligence
          </h1>
          <div className="flex items-center gap-3">
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg border border-border/50 hover:bg-muted text-muted-foreground transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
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
        </div>

        {/* Summary Cards */}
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
            label="Tokens Used"
            value={formatTokens(
              (workspaceCosts?.input_tokens ?? 0) +
                (workspaceCosts?.output_tokens ?? 0),
            )}
            subtext={`${formatTokens(workspaceCosts?.input_tokens ?? 0)} in / ${formatTokens(workspaceCosts?.output_tokens ?? 0)} out`}
            icon={Activity}
            iconBg="bg-purple-500/10 text-purple-400"
          />
        </div>

        {/* Cost Trends */}
        {prevWorkspaceCosts && workspaceCosts && period !== "all" && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                {(workspaceCosts.total_usd ?? 0) <=
                (prevWorkspaceCosts.total_usd ?? 0) ? (
                  <TrendingDown className="h-4 w-4 text-emerald-400" />
                ) : (
                  <TrendingUp className="h-4 w-4 text-red-400" />
                )}
                <CardTitle className="text-sm font-semibold tracking-tight">
                  Cost Trends
                </CardTitle>
                <span className="text-[10px] text-muted-foreground/60 ml-auto">
                  vs previous{" "}
                  {period === "7d"
                    ? "7 days"
                    : period === "30d"
                      ? "30 days"
                      : "90 days"}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/30">
                <div className="px-4">
                  <TrendCard
                    label="Total Cost"
                    current={workspaceCosts.total_usd}
                    previous={prevWorkspaceCosts.total_usd}
                  />
                </div>
                <div className="px-4">
                  <TrendCard
                    label="Avg Cost per Event"
                    current={
                      workspaceCosts.event_count > 0
                        ? workspaceCosts.total_usd / workspaceCosts.event_count
                        : 0
                    }
                    previous={
                      prevWorkspaceCosts.event_count > 0
                        ? prevWorkspaceCosts.total_usd /
                          prevWorkspaceCosts.event_count
                        : 0
                    }
                  />
                </div>
                <div className="px-4">
                  <TrendCard
                    label="Total Events"
                    current={workspaceCosts.event_count}
                    previous={prevWorkspaceCosts.event_count}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Spend Over Time + Budget */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold tracking-tight">
                  Spend Over Time
                </CardTitle>
                <div className="flex gap-1 rounded-md border border-border/40 p-0.5">
                  {GRANULARITY.map((g) => (
                    <button
                      key={g.value}
                      onClick={() => setGranularity(g.value)}
                      className={cn(
                        "px-2 py-1 text-[10px] font-medium rounded transition-all",
                        granularity === g.value
                          ? "bg-zinc-700 text-zinc-100"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={wsChartData.length > 0 ? wsChartData : chartData}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="gradSpend"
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
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="oklch(0.3 0.005 260)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey={wsChartData.length > 0 ? "period" : "date"}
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
                      dataKey="total_usd"
                      stroke={CHART_COLORS.worker}
                      strokeWidth={2}
                      fill="url(#gradSpend)"
                      animationDuration={1200}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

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
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cost Breakdown Tabs */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold tracking-tight">
                  Cost Breakdown
                </CardTitle>
                <div className="flex gap-1 rounded-md border border-border/40 p-0.5">
                  {[
                    {
                      value: "model" as const,
                      label: "By Model",
                      icon: PieChartIcon,
                    },
                    {
                      value: "project" as const,
                      label: "By Task",
                      icon: BarChart3,
                    },
                    {
                      value: "thread" as const,
                      label: "Top Spend",
                      icon: List,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.value}
                      onClick={() => setBreakdownTab(tab.value)}
                      className={cn(
                        "flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded transition-all",
                        breakdownTab === tab.value
                          ? "bg-zinc-700 text-zinc-100"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <tab.icon className="h-3 w-3" />
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {breakdownTab === "model" && (
                <div className="space-y-3">
                  {costByModel.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No model cost data available.
                    </p>
                  ) : (
                    costByModel.map((entry) => {
                      const badge = getModelBadge(entry.model);
                      const maxUsd = costByModel[0]?.total_usd ?? 1;
                      const barWidth =
                        maxUsd > 0 ? (entry.total_usd / maxUsd) * 100 : 0;
                      return (
                        <div
                          key={entry.model}
                          className="group relative flex items-center gap-4 px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors"
                        >
                          <div
                            className="absolute inset-y-0 left-0 rounded-lg opacity-[0.06] group-hover:opacity-[0.1] transition-opacity"
                            style={{
                              width: `${barWidth}%`,
                              backgroundColor: getModelColor(entry.model),
                            }}
                          />
                          <span
                            className={cn(
                              "relative inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-[10px] font-semibold w-16 text-center",
                              badge.bg,
                              badge.text,
                              badge.border,
                            )}
                          >
                            {badge.label}
                          </span>
                          <div className="relative flex-1 min-w-0">
                            <span className="text-xs text-muted-foreground">
                              {formatTokens(entry.input_tokens)} in /{" "}
                              {formatTokens(entry.output_tokens)} out
                            </span>
                          </div>
                          <span className="relative text-xs font-mono font-medium tabular-nums">
                            {formatCurrency(entry.total_usd)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {breakdownTab === "project" && (
                <div className="space-y-1">
                  {sortedTaskCosts.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No task cost data available.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-[1fr_auto_auto] gap-4 px-3 py-2 text-[10px] font-medium text-muted-foreground/70 uppercase tracking-wider">
                        <span>Task</span>
                        <span className="w-16 text-center">Model</span>
                        <span className="w-20 text-right">Cost</span>
                      </div>
                      {sortedTaskCosts.slice(0, 10).map((task) => {
                        const badge = getModelBadge(task.model);
                        const barWidth =
                          maxTaskCost > 0
                            ? (task.cost_usd / maxTaskCost) * 100
                            : 0;
                        return (
                          <div
                            key={task.taskId}
                            className="group relative grid grid-cols-[1fr_auto_auto] gap-4 items-center px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors"
                          >
                            <div
                              className="absolute inset-y-0 left-0 rounded-lg opacity-[0.06] group-hover:opacity-[0.1] transition-opacity"
                              style={{
                                width: `${barWidth}%`,
                                backgroundColor: CHART_COLORS.worker,
                              }}
                            />
                            <span className="relative text-xs font-medium truncate">
                              {task.taskTitle}
                            </span>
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
                            <span className="relative w-20 text-right text-xs font-mono font-medium tabular-nums">
                              {formatCurrency(task.cost_usd)}
                            </span>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              )}

              {breakdownTab === "thread" && (
                <div className="space-y-1">
                  {sortedTaskCosts.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No spending data available.
                    </p>
                  ) : (
                    <>
                      <div className="px-3 py-2 text-[10px] font-medium text-muted-foreground/70 uppercase tracking-wider">
                        Top Spending Tasks
                      </div>
                      {sortedTaskCosts.slice(0, 10).map((task, idx) => (
                        <div
                          key={task.taskId}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/30 transition-colors"
                        >
                          <span className="text-[10px] font-mono text-muted-foreground/60 w-5 text-right">
                            {idx + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">
                              {task.taskTitle}
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {getModelBadge(task.model).label}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-medium tabular-nums">
                            {formatCurrency(task.cost_usd)}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Donut chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold tracking-tight">
                {breakdownTab === "model" ? "Model Split" : "Worker vs Brain"}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center pt-2">
              {breakdownTab === "model" && modelPieData.length > 0 ? (
                <>
                  <div className="relative h-52 w-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={modelPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={85}
                          paddingAngle={3}
                          dataKey="value"
                          stroke="none"
                          animationDuration={1000}
                        >
                          {modelPieData.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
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
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-lg font-bold tracking-tight tabular-nums">
                        {formatCurrency(
                          modelPieData.reduce((s, e) => s + e.value, 0),
                        )}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        total
                      </span>
                    </div>
                  </div>
                  <div className="w-full space-y-2.5 mt-4">
                    {modelPieData.map((entry) => {
                      const totalVal = modelPieData.reduce(
                        (s, e) => s + e.value,
                        0,
                      );
                      const pct =
                        totalVal > 0
                          ? ((entry.value / totalVal) * 100).toFixed(1)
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
              ) : summary &&
                (summary.worker_usd > 0 || summary.brain_usd > 0) ? (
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
                          {pieData.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-lg font-bold tracking-tight tabular-nums">
                        {formatCurrency(summary.total_usd)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        total
                      </span>
                    </div>
                  </div>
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

        {/* Budget Settings */}
        <BudgetSettings workspaceId={workspaceId} />
      </div>
    </div>
  );
}
