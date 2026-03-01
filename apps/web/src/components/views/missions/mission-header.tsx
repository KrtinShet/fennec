"use client";

import type { Mission } from "@/lib/types";
import { Badge } from "@/components/ui";
import { relativeTime } from "@/lib/format";

type BadgeVariant = "default" | "red" | "teal" | "muted" | "outline";

const STATUS_CONFIG: Record<Mission["status"], { variant: BadgeVariant; label: string }> = {
  planning: { variant: "muted", label: "Planning" },
  approved: { variant: "outline", label: "Approved" },
  executing: { variant: "teal", label: "Executing" },
  paused: { variant: "default", label: "Paused" },
  validating: { variant: "outline", label: "Validating" },
  completed: { variant: "teal", label: "Completed" },
  failed: { variant: "red", label: "Failed" },
};

const STRATEGY_CONFIG: Record<string, { variant: BadgeVariant; label: string }> = {
  parallel: { variant: "teal", label: "Parallel" },
  sequential: { variant: "default", label: "Sequential" },
  auto: { variant: "muted", label: "Auto" },
};

function formatElapsed(startedAt: string | null, completedAt: string | null): string {
  if (!startedAt) return "--";
  const start = new Date(startedAt).getTime();
  const end = completedAt ? new Date(completedAt).getTime() : Date.now();
  const seconds = Math.floor((end - start) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

interface MissionHeaderProps {
  mission: Mission;
}

export function MissionHeader({ mission }: MissionHeaderProps) {
  const statusInfo = STATUS_CONFIG[mission.status];
  const strategyInfo = STRATEGY_CONFIG[mission.strategy] ?? { variant: "muted" as const, label: mission.strategy };

  return (
    <div className="space-y-3">
      {/* Title + badges row */}
      <div className="flex items-start gap-3">
        <h1 className="flex-1 min-w-0 text-lg font-semibold text-text-primary truncate">
          {mission.title}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant={statusInfo.variant} size="md" dot pulse={mission.status === "executing"}>
            {statusInfo.label}
          </Badge>
          <Badge variant={strategyInfo.variant} size="sm">
            {strategyInfo.label}
          </Badge>
        </div>
      </div>

      {/* Intent */}
      <p className="text-sm text-text-secondary leading-relaxed">
        {mission.intent}
      </p>

      {/* Meta row */}
      <div className="flex items-center gap-4 text-[11px] text-text-muted">
        <span>
          Created {relativeTime(mission.createdAt)}
        </span>
        {mission.startedAt && (
          <span className="font-mono tabular-nums">
            Elapsed: {formatElapsed(mission.startedAt, mission.completedAt)}
          </span>
        )}
        {mission.groupId && (
          <span className="font-mono text-text-muted/60">
            Group: {mission.groupId.slice(0, 8)}
          </span>
        )}
      </div>
    </div>
  );
}
