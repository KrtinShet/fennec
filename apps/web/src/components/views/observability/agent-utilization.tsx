"use client";

import type { AgentWorkloadEntry, DashboardMetrics } from "@/lib/types";
import { Card, SectionHeader, Skeleton } from "@/components/ui";

interface AgentUtilizationProps {
  workload: AgentWorkloadEntry[] | undefined;
  dashboard: DashboardMetrics | undefined;
  isLoading: boolean;
  maxSlots?: number;
}

export function AgentUtilization({ workload, dashboard, isLoading, maxSlots = 6 }: AgentUtilizationProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Agent Utilization" />
        <div className="mt-4 flex justify-center">
          <Skeleton className="h-[100px] w-[100px] rounded-full" />
        </div>
      </Card>
    );
  }

  const activeCount = dashboard?.activeAgentCount ?? 0;
  const percentage = Math.round((activeCount / maxSlots) * 100);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Build agent slot tiles
  const slots = Array.from({ length: maxSlots }, (_, i) => i < activeCount);

  return (
    <Card className="p-4">
      <SectionHeader title="Agent Utilization" />
      <div className="mt-4 flex flex-col items-center gap-4">
        {/* Circular gauge */}
        <div className="relative flex shrink-0 items-center justify-center">
          <svg width="100" height="100" className="-rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-border-default"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className={percentage > 80 ? "text-fennec-red-400" : "text-teal-400"}
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold text-text-primary tabular-nums">{activeCount}</span>
            <span className="text-[10px] text-text-muted">/ {maxSlots}</span>
          </div>
        </div>

        {/* Slot tiles */}
        <div className="flex gap-1.5">
          {slots.map((active, i) => (
            <div
              key={i}
              className={`h-4 w-4 rounded-sm transition-colors ${
                active ? "bg-teal-500" : "bg-bg-sunken"
              }`}
            />
          ))}
        </div>

        {/* Agent list */}
        {workload && workload.length > 0 && (
          <div className="w-full space-y-1 border-t border-border-subtle pt-3">
            {workload.map((agent) => (
              <div key={agent.agentPlugin} className="flex items-center justify-between text-xs">
                <span className="text-text-secondary">{agent.agentPlugin}</span>
                <span className="font-mono text-text-muted tabular-nums">
                  {agent.activeSessions} active / {agent.totalSessionsToday} today
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
