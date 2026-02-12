"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Task, TaskStatus, STATUS_LABELS, STATUS_COLORS } from "@/types/task";
import { TaskCard } from "./task-card";
import { Inbox, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Subtle background tint per status for the whole column. */
const COLUMN_BG: Record<TaskStatus, string> = {
  pending: "bg-gray-500/[0.02]",
  queued: "bg-gray-500/[0.02]",
  running: "bg-yellow-500/[0.02]",
  done: "bg-green-500/[0.02]",
  failed: "bg-red-500/[0.02]",
  blocked: "bg-orange-500/[0.02]",
  cancelled: "bg-gray-500/[0.02]",
};

/** Status dot color. */
const STATUS_DOT: Record<TaskStatus, string> = {
  pending: "bg-gray-400",
  queued: "bg-gray-400",
  running: "bg-yellow-400",
  done: "bg-green-400",
  failed: "bg-red-400",
  blocked: "bg-orange-400",
  cancelled: "bg-gray-400",
};

interface TaskColumnProps {
  status: TaskStatus;
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onAddClick?: () => void;
}

export function TaskColumn({
  status,
  tasks,
  onTaskClick,
  onAddClick,
}: TaskColumnProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div
      className={cn(
        "flex flex-col flex-1 rounded-lg",
        "w-full md:min-w-[260px] md:max-w-[300px]",
        COLUMN_BG[status],
      )}
    >
      {/* Column header - hidden on mobile since we use pill tabs */}
      <div className="hidden md:flex items-center gap-2 mb-3 px-2 pt-2">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        <span
          className={cn("h-2 w-2 rounded-full shrink-0", STATUS_DOT[status])}
        />

        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/70">
          {STATUS_LABELS[status]}
        </h3>

        <Badge
          variant="secondary"
          className={cn(
            "text-[10px] px-1.5 py-0 rounded-full",
            STATUS_COLORS[status],
          )}
        >
          {tasks.length}
        </Badge>

        <div className="flex-1" />

        {onAddClick && (
          <button
            type="button"
            onClick={onAddClick}
            className="rounded-md p-0.5 text-muted-foreground/50 hover:text-foreground hover:bg-muted transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Column body */}
      {!collapsed && (
        <div className="flex flex-col gap-2 overflow-y-auto flex-1 px-0 md:px-1 pb-2 md:pr-1 stagger-list">
          {tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center border-2 border-dashed border-border/40 rounded-lg mx-1">
              <Inbox className="h-4 w-4 text-muted-foreground/30 mb-1.5" />
              <p className="text-[11px] text-muted-foreground/50">
                No {STATUS_LABELS[status].toLowerCase()} tasks
              </p>
            </div>
          ) : (
            tasks.map((task) => (
              <TaskCard key={task.id} task={task} onClick={onTaskClick} />
            ))
          )}
        </div>
      )}

      {/* Collapsed indicator */}
      {collapsed && tasks.length > 0 && (
        <div className="px-2 pb-2">
          <p className="text-[10px] text-muted-foreground/50 text-center">
            {tasks.length} task{tasks.length !== 1 ? "s" : ""} hidden
          </p>
        </div>
      )}
    </div>
  );
}
