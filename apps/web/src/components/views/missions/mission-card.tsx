"use client";

import type { Mission, MissionStatus } from "@/lib/types";
import { Badge, Card, ProgressBar } from "@/components/ui";
import { relativeTime } from "@/lib/format";

type BadgeVariant = "default" | "red" | "teal" | "muted" | "outline";

const STATUS_CONFIG: Record<MissionStatus, { variant: BadgeVariant; label: string }> = {
  planning: { variant: "muted", label: "Planning" },
  approved: { variant: "outline", label: "Approved" },
  executing: { variant: "teal", label: "Executing" },
  paused: { variant: "default", label: "Paused" },
  validating: { variant: "outline", label: "Validating" },
  completed: { variant: "teal", label: "Completed" },
  failed: { variant: "red", label: "Failed" },
};

interface MissionCardProps {
  mission: Mission;
  onClick: (mission: Mission) => void;
}

export function MissionCard({ mission, onClick }: MissionCardProps) {
  const statusInfo = STATUS_CONFIG[mission.status];
  const progress = mission.progress;
  const percentage = progress && progress.totalTasks > 0
    ? Math.round((progress.completedTasks / progress.totalTasks) * 100)
    : 0;

  return (
    <Card
      hover
      className="flex flex-col gap-3 px-4 py-4"
      onClick={() => onClick(mission)}
    >
      {/* Top row: title + status */}
      <div className="flex items-start gap-2">
        <h3 className="flex-1 min-w-0 text-sm font-medium text-text-primary truncate">
          {mission.title}
        </h3>
        <Badge
          variant={statusInfo.variant}
          size="sm"
          dot
          pulse={mission.status === "executing"}
        >
          {statusInfo.label}
        </Badge>
      </div>

      {/* Intent (truncated) */}
      <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">
        {mission.intent}
      </p>

      {/* Progress bar */}
      {progress && progress.totalTasks > 0 && (
        <div className="space-y-1">
          <ProgressBar
            value={percentage}
            color={progress.failedTasks > 0 ? "red" : "teal"}
          />
          <div className="flex items-center justify-between text-[10px] text-text-muted/60 tabular-nums">
            <span>{progress.completedTasks}/{progress.totalTasks} tasks</span>
            <span>{percentage}%</span>
          </div>
        </div>
      )}

      {/* Footer meta */}
      <div className="flex items-center gap-3 text-[10px] text-text-muted/50">
        <span className="font-mono tabular-nums">
          {relativeTime(mission.createdAt)}
        </span>
        <span className="rounded-full bg-bg-sunken px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
          {mission.strategy}
        </span>
        {progress && progress.totalTasks > 0 && (
          <span className="tabular-nums">
            {progress.totalTasks} task{progress.totalTasks !== 1 ? "s" : ""}
          </span>
        )}
      </div>
    </Card>
  );
}
