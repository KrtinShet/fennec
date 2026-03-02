"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Pill, StatusDot, EmptyState } from "@/components/ui";
import { useTasks, useAgents } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import type { Task, TaskStatus, TaskPriority } from "@/lib/types";

type SortKey = "title" | "status" | "priority" | "createdAt";
type SortDir = "asc" | "desc";

type BadgeVariant = "default" | "red" | "teal" | "muted" | "outline";

const STATUS_BADGE: Record<TaskStatus, { variant: BadgeVariant; label: string }> = {
  open: { variant: "outline", label: "Open" },
  assigned: { variant: "default", label: "Assigned" },
  in_progress: { variant: "teal", label: "In Progress" },
  review: { variant: "default", label: "Review" },
  done: { variant: "muted", label: "Done" },
  closed: { variant: "muted", label: "Closed" },
};

const PRIORITY_BADGE: Record<TaskPriority, { variant: BadgeVariant; label: string }> = {
  high: { variant: "red", label: "High" },
  medium: { variant: "default", label: "Medium" },
  low: { variant: "muted", label: "Low" },
};

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const STATUS_ORDER: Record<TaskStatus, number> = {
  in_progress: 0,
  assigned: 1,
  open: 2,
  review: 3,
  done: 4,
  closed: 5,
};

const FILTER_OPTIONS: Array<{ label: string; value: TaskPriority | "all" }> = [
  { label: "All", value: "all" },
  { label: "High", value: "high" },
  { label: "Medium", value: "medium" },
  { label: "Low", value: "low" },
];

function compareTasks(a: Task, b: Task, sortKey: SortKey, sortDir: SortDir): number {
  let cmp = 0;

  switch (sortKey) {
    case "title":
      cmp = a.title.localeCompare(b.title);
      break;
    case "status":
      cmp =
        (STATUS_ORDER[a.status as TaskStatus] ?? 99) -
        (STATUS_ORDER[b.status as TaskStatus] ?? 99);
      break;
    case "priority":
      cmp =
        (PRIORITY_ORDER[a.priority as TaskPriority] ?? 99) -
        (PRIORITY_ORDER[b.priority as TaskPriority] ?? 99);
      break;
    case "createdAt":
      cmp =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      break;
  }

  return sortDir === "asc" ? cmp : -cmp;
}


export function TaskList({ projectId }: { projectId: string }) {
  const { data: tasks = [], isLoading } = useTasks({ projectId });
  const { data: agents = [] } = useAgents();
  const { openPanel } = usePanelState();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { allowed: canEdit, reason: editReason } = usePermissions("developer");

  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [executingIds, setExecutingIds] = useState<Set<string>>(new Set());

  const agentByTaskId = new Map<string, string>();
  for (const agent of agents) {
    if (agent.taskId) {
      agentByTaskId.set(agent.taskId, agent.sessionId);
    }
  }

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  async function handleExecute(taskId: string) {
    setExecutingIds((prev) => new Set(prev).add(taskId));
    try {
      await api.tasks.execute(taskId);
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["agents"] });
      toast.success("Execution started");
    } catch {
      toast.error("Failed to start execution");
    } finally {
      setExecutingIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  }

  const filtered =
    priorityFilter === "all"
      ? tasks
      : tasks.filter((t: Task) => t.priority === priorityFilter);

  const sorted = [...filtered].sort((a: Task, b: Task) =>
    compareTasks(a, b, sortKey, sortDir),
  );

  const sortArrow = (key: SortKey) =>
    sortKey === key ? (sortDir === "asc" ? " \u2191" : " \u2193") : "";

  if (!isLoading && tasks.length === 0) {
    return (
      <EmptyState
        title="No tasks yet"
        description="Create a task to get started, or import tasks from markdown or YAML."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Priority filter pills + actions */}
      <div className="flex items-center gap-1.5">
        {FILTER_OPTIONS.map((opt) => (
          <Pill
            key={opt.value}
            active={priorityFilter === opt.value}
            onClick={() => setPriorityFilter(opt.value)}
          >
            {opt.label}
          </Pill>
        ))}
        <span className="ml-auto font-mono text-[11px] text-text-muted/40 tabular-nums">
          {sorted.length}
        </span>
        {canEdit ? (
          <Button size="sm" onClick={() => openPanel("create-task", { projectId })}>
            + Task
          </Button>
        ) : (
          <span title={editReason} className="rounded-lg bg-bg-surface px-3 py-1.5 text-xs text-text-muted cursor-not-allowed">
            + Task
          </span>
        )}
      </div>

      {/* Table */}
      <div className="rounded-lg border border-border-subtle overflow-hidden">
        {/* Header row */}
        <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-2 bg-bg-surface/60 backdrop-blur-sm border-b border-border-subtle">
          <button
            className="flex-1 min-w-0 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted hover:text-text-secondary transition-colors"
            onClick={() => handleSort("title")}
          >
            Title{sortArrow("title")}
          </button>
          <button
            className="w-[110px] shrink-0 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted hover:text-text-secondary transition-colors"
            onClick={() => handleSort("status")}
          >
            Status{sortArrow("status")}
          </button>
          <button
            className="w-[100px] shrink-0 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted hover:text-text-secondary transition-colors"
            onClick={() => handleSort("priority")}
          >
            Priority{sortArrow("priority")}
          </button>
          <div className="w-[140px] shrink-0 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Agent
          </div>
          <button
            className="w-[100px] shrink-0 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted hover:text-text-secondary transition-colors"
            onClick={() => handleSort("createdAt")}
          >
            Created{sortArrow("createdAt")}
          </button>
          <div className="w-[80px] shrink-0" />
        </div>

        {/* Data rows */}
        {sorted.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-text-muted">
            No tasks match the current filter.
          </div>
        ) : (
          sorted.map((task: Task) => {
            const status = task.status as TaskStatus;
            const priority = task.priority as TaskPriority;
            const statusInfo = STATUS_BADGE[status] ?? STATUS_BADGE.open;
            const priorityInfo = PRIORITY_BADGE[priority] ?? PRIORITY_BADGE.medium;
            const agentSessionId = agentByTaskId.get(task.id);
            const canExecute = status === "open" || status === "assigned";
            const isExecuting = executingIds.has(task.id);

            return (
              <div
                key={task.id}
                className="flex items-center gap-3 px-4 py-2.5 border-b border-border-subtle hover:bg-bg-surface/40 cursor-pointer transition-colors"
                onClick={() => openPanel("task-detail", { taskId: task.id })}
              >
                {/* Title */}
                <div className="flex-1 min-w-0">
                  <span className="text-sm text-text-primary truncate block">
                    {task.title}
                  </span>
                </div>

                {/* Status */}
                <div className="w-[110px] shrink-0">
                  <Badge variant={statusInfo.variant} size="sm">
                    {statusInfo.label}
                  </Badge>
                </div>

                {/* Priority */}
                <div className="w-[100px] shrink-0">
                  <Badge variant={priorityInfo.variant} size="sm">
                    {priorityInfo.label}
                  </Badge>
                </div>

                {/* Agent */}
                <div className="w-[140px] shrink-0 flex items-center gap-1.5">
                  {agentSessionId ? (
                    <>
                      <StatusDot status="active" pulse size="sm" />
                      <span className="text-xs text-text-secondary truncate">
                        {agentSessionId.slice(0, 8)}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-text-muted">--</span>
                  )}
                </div>

                {/* Created */}
                <div className="w-[100px] shrink-0">
                  <span className="text-xs text-text-muted">
                    {relativeTime(task.createdAt)}
                  </span>
                </div>

                {/* Execute action */}
                <div className="w-[80px] shrink-0 flex justify-end">
                  {canEdit && canExecute && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={isExecuting}
                      onClick={(e: React.MouseEvent) => {
                        e.stopPropagation();
                        void handleExecute(task.id);
                      }}
                    >
                      {isExecuting ? "..." : "Execute"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
