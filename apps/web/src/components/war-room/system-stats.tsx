"use client";

import { Badge } from "@/components/ui";
import { formatUsd } from "@/lib/format";
import type { CostSummary, AgentHandle } from "@/lib/types";

interface SystemStatsProps {
  agents: AgentHandle[];
  costSummary: CostSummary | undefined;
  attentionCount: number;
  daemonUptime: number | undefined;
  isLoading: boolean;
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function SystemStats({
  agents,
  costSummary,
  attentionCount,
  daemonUptime,
  isLoading,
}: SystemStatsProps) {
  const activeCount = agents.length;
  const totalCost = costSummary ? formatUsd(costSummary.totalCost) : "$0.00";

  if (isLoading) {
    return (
      <div className="flex items-center gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-8 w-28 animate-shimmer rounded-lg bg-bg-sunken" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge variant={activeCount > 0 ? "teal" : "muted"} dot pulse={activeCount > 0} size="md">
        {activeCount} active
      </Badge>

      {attentionCount > 0 && (
        <Badge variant="red" dot pulse size="md">
          {attentionCount} need input
        </Badge>
      )}

      <Badge variant="outline" size="md">
        {totalCost}
      </Badge>

      {daemonUptime !== undefined && (
        <Badge variant="muted" size="md">
          uptime {formatUptime(daemonUptime)}
        </Badge>
      )}
    </div>
  );
}
