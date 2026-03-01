"use client";

import type { TaskGroup, TaskGroupStatus } from "@/lib/types";
import { Badge, Card, ProgressBar } from "@/components/ui";
import { relativeTime } from "@/lib/format";

type BadgeVariant = "default" | "red" | "teal" | "muted" | "outline";

const STATUS_CONFIG: Record<TaskGroupStatus, { variant: BadgeVariant; label: string }> = {
  open: { variant: "outline", label: "Open" },
  executing: { variant: "teal", label: "Executing" },
  completed: { variant: "muted", label: "Completed" },
  failed: { variant: "red", label: "Failed" },
};

interface TaskGroupCardProps {
  group: TaskGroup;
  taskCount?: number;
  completedCount?: number;
  failedCount?: number;
  onClick: (group: TaskGroup) => void;
}

export function TaskGroupCard({
  group,
  taskCount = 0,
  completedCount = 0,
  failedCount = 0,
  onClick,
}: TaskGroupCardProps) {
  const statusInfo = STATUS_CONFIG[group.status];
  const percentage = taskCount > 0 ? Math.round((completedCount / taskCount) * 100) : 0;

  return (
    <Card
      hover
      className="flex flex-col gap-3 px-4 py-4"
      onClick={() => onClick(group)}
    >
      {/* Title + status */}
      <div className="flex items-start gap-2">
        <h3 className="flex-1 min-w-0 text-sm font-medium text-text-primary truncate">
          {group.title}
        </h3>
        <Badge
          variant={statusInfo.variant}
          size="sm"
          dot
          pulse={group.status === "executing"}
        >
          {statusInfo.label}
        </Badge>
      </div>

      {/* Description */}
      {group.description && (
        <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">
          {group.description}
        </p>
      )}

      {/* Progress */}
      {taskCount > 0 && (
        <div className="space-y-1">
          <ProgressBar
            value={percentage}
            color={failedCount > 0 ? "red" : "teal"}
          />
          <div className="flex items-center justify-between text-[10px] text-text-muted/60 tabular-nums">
            <span>{completedCount}/{taskCount} tasks</span>
            <span>{percentage}%</span>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center gap-3 text-[10px] text-text-muted/50">
        <span className="font-mono tabular-nums">
          {relativeTime(group.createdAt)}
        </span>
        {taskCount > 0 && (
          <span className="tabular-nums">
            {taskCount} task{taskCount !== 1 ? "s" : ""}
          </span>
        )}
        {group.prUrl && (
          <span className="text-teal-400/70">PR linked</span>
        )}
      </div>
    </Card>
  );
}
