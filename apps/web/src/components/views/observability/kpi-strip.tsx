"use client";

import type { DashboardMetrics } from "@/lib/types";
import { formatUsd } from "@/lib/format";
import { Metric, Skeleton } from "@/components/ui";

function formatDuration(ms: number | null): string {
  if (ms === null) return "--";
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSec = seconds % 60;
  return `${minutes}m ${remainingSec}s`;
}

interface KpiStripProps {
  data: DashboardMetrics | undefined;
  isLoading: boolean;
}

export function KpiStrip({ data, isLoading }: KpiStripProps) {
  if (isLoading) {
    return (
      <div className="flex flex-wrap gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-[72px] w-44" />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const completionAccent = data.completionRate > 80 ? "teal" as const : data.completionRate < 50 ? "red" as const : "default" as const;

  // Daily cost burn = totalCostToday
  const dailyCost = formatUsd(data.totalCostToday);

  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="relative">
        <Metric
          label="Active Agents"
          value={data.activeAgentCount}
          accent="teal"
        />
        {data.activeAgentCount > 0 && (
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-teal-400 animate-pulse-dot" />
        )}
      </div>
      <Metric
        label="Queue Depth"
        value={data.pendingTaskCount}
        sub={data.blockedTaskCount > 0 ? `${data.blockedTaskCount} blocked` : undefined}
      />
      <Metric
        label="Avg Cycle Time"
        value={formatDuration(data.avgCycleTimeMs)}
      />
      <Metric
        label="Completion Rate"
        value={`${Math.round(data.completionRate)}%`}
        accent={completionAccent}
        sub={`${data.tasksCompletedLast7Days} / 7d`}
      />
      <Metric
        label="Cost Burn Rate"
        value={dailyCost}
        accent="red"
        sub="/day"
      />
    </div>
  );
}
