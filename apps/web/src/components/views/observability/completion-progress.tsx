"use client";

import type { DashboardMetrics } from "@/lib/types";
import { Card, SectionHeader, ProgressBar, Skeleton, EmptyState } from "@/components/ui";

interface CompletionProgressProps {
  data: DashboardMetrics | undefined;
  isLoading: boolean;
}

export function CompletionProgress({ data, isLoading }: CompletionProgressProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Completion Progress" />
        <div className="mt-4 space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </Card>
    );
  }

  if (!data || data.totalTasks === 0) {
    return (
      <Card className="p-4">
        <SectionHeader title="Completion Progress" />
        <EmptyState title="No tasks yet" description="Task completion will appear here" />
      </Card>
    );
  }

  const statuses = Object.entries(data.tasksByStatus);
  const doneCount = (data.tasksByStatus["done"] ?? 0) + (data.tasksByStatus["closed"] ?? 0);
  const overallPct = data.totalTasks > 0 ? Math.round((doneCount / data.totalTasks) * 100) : 0;

  return (
    <Card className="p-4">
      <SectionHeader title="Completion Progress" />
      <div className="mt-4 space-y-4">
        {/* Overall progress */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-text-secondary">Overall</span>
            <span className="font-mono text-text-primary tabular-nums">{overallPct}%</span>
          </div>
          <ProgressBar value={overallPct} />
        </div>

        {/* Status breakdown */}
        <div className="space-y-2">
          {statuses.map(([status, count]) => (
            <div key={status} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: STATUS_COLORS[status] ?? "#5c5c55" }}
                />
                <span className="text-text-secondary capitalize">{status.replace("_", " ")}</span>
              </div>
              <span className="font-mono text-text-secondary tabular-nums">{count}</span>
            </div>
          ))}
        </div>

        {/* Priority breakdown */}
        <div className="border-t border-border-subtle pt-3">
          <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-text-muted">By Priority</p>
          <div className="flex gap-4">
            {Object.entries(data.tasksByPriority).map(([priority, count]) => (
              <div key={priority} className="flex items-center gap-1.5 text-xs">
                <span className={`h-1.5 w-1.5 rounded-full ${
                  priority === "high" ? "bg-fennec-red-400" :
                  priority === "medium" ? "bg-text-secondary" :
                  "bg-text-muted/40"
                }`} />
                <span className="text-text-secondary capitalize">{priority}</span>
                <span className="font-mono text-text-muted tabular-nums">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

const STATUS_COLORS: Record<string, string> = {
  open: "#8a8a82",
  assigned: "#b8b8af",
  in_progress: "#41c8cc",
  review: "#7edfe2",
  done: "#1c767a",
  closed: "#5c5c55",
};
