"use client";

import type { TaskTimelineResult } from "@/lib/types";
import { Card, SectionHeader, Skeleton, EmptyState, Badge } from "@/components/ui";

const STAGE_COLORS: Record<string, string> = {
  queued: "#5c5c55",
  creating_workspace: "#4a90d9",
  building_context: "#9b6ed0",
  spawning_agent: "#d97b33",
  running: "#41c8cc",
  verifying: "#d4c952",
  committing: "#3cb371",
  creating_pr: "#2eab5e",
  completed: "#1c767a",
  failed: "#e0503a",
};

function formatDuration(ms: number | null): string {
  if (ms === null) return "...";
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

interface TaskTimelineDetailProps {
  data: TaskTimelineResult | undefined;
  isLoading: boolean;
}

export function TaskTimelineDetail({ data, isLoading }: TaskTimelineDetailProps) {
  if (isLoading) {
    return (
      <Card className="p-4">
        <SectionHeader title="Task Timeline" />
        <Skeleton className="mt-4 h-32 w-full" />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card className="p-4">
        <SectionHeader title="Task Timeline" />
        <EmptyState title="No timeline data" description="Select a task to view its execution timeline" />
      </Card>
    );
  }

  const totalMs = data.totalDurationMs || 1;

  return (
    <Card className="p-4">
      <div className="mb-4">
        <SectionHeader title="Task Timeline" />
        <div className="mt-2 flex items-center gap-3">
          <span className="text-sm text-text-primary truncate">{data.taskTitle}</span>
          <Badge variant={data.status === "completed" ? "teal" : data.status === "failed" ? "red" : "default"}>
            {data.status}
          </Badge>
          <span className="text-xs text-text-muted">Attempt {data.attempt}</span>
          <span className="ml-auto text-xs font-mono text-text-secondary tabular-nums">
            {formatDuration(data.totalDurationMs)}
          </span>
        </div>
      </div>

      {/* Gantt bars */}
      <div className="space-y-1.5">
        {data.stages.map((stage, i) => {
          const widthPct = stage.durationMs !== null
            ? Math.max(2, (stage.durationMs / totalMs) * 100)
            : 100;
          const color = STAGE_COLORS[stage.stage] ?? "#5c5c55";

          return (
            <div key={i} className="group flex items-center gap-3">
              <span className="w-28 shrink-0 text-right text-[11px] text-text-muted truncate">
                {stage.stage.replace("_", " ")}
              </span>
              <div className="relative flex-1 h-5 bg-bg-sunken rounded overflow-hidden">
                <div
                  className="h-full rounded transition-all duration-300"
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: color,
                    opacity: stage.exitedAt ? 1 : 0.6,
                  }}
                />
                {/* Tooltip on hover */}
                <div className="absolute inset-0 flex items-center px-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="text-[10px] font-mono text-white drop-shadow-lg">
                    {formatDuration(stage.durationMs)}
                  </span>
                </div>
              </div>
              <span className="w-16 shrink-0 text-right text-[10px] font-mono text-text-muted tabular-nums">
                {formatDuration(stage.durationMs)}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
