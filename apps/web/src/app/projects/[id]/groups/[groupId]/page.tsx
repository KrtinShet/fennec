"use client";

import { use, useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTaskGroup, useAgents } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Card, EmptyState, Metric, ProgressBar, StatusDot } from "@/components/ui";
import { WorkflowBreadcrumb } from "@/components/workflow-breadcrumb";
import type { Task, TaskGroupStatus, TaskStatus, TaskPriority } from "@/lib/types";

const GROUP_STATUS: Record<TaskGroupStatus, { variant: "default" | "red" | "teal" | "muted" | "outline"; label: string }> = {
  open: { variant: "outline", label: "Open" },
  executing: { variant: "teal", label: "Executing" },
  completed: { variant: "muted", label: "Completed" },
  failed: { variant: "red", label: "Failed" },
};

const TASK_STATUS: Record<TaskStatus, { variant: "default" | "red" | "teal" | "muted" | "outline"; dot: "active" | "pending" | "completed" | "errored" | "default" }> = {
  open: { variant: "outline", dot: "pending" },
  assigned: { variant: "default", dot: "pending" },
  in_progress: { variant: "teal", dot: "active" },
  review: { variant: "default", dot: "active" },
  done: { variant: "muted", dot: "completed" },
  closed: { variant: "muted", dot: "default" },
};

const PRIORITY_VARIANT: Record<TaskPriority, "default" | "red" | "muted"> = {
  high: "red",
  medium: "default",
  low: "muted",
};

export default function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string; groupId: string }>;
}) {
  const { id, groupId } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();
  const toast = useToast();

  const { data: group, isLoading } = useTaskGroup(groupId);
  const { data: agents } = useAgents();

  const [executing, setExecuting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const tasks: Task[] = group?.tasks ?? [];
  const completedCount = tasks.filter((t) => t.status === "done").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress" || t.status === "assigned").length;
  const failedCount = tasks.filter((t) => t.status === "closed").length;
  const openCount = tasks.filter((t) => t.status === "open").length;
  const percentage = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  // Map taskId → agent session for showing active indicators
  const agentByTask = new Map<string, { sessionId: string }>();
  for (const agent of agents ?? []) {
    if (agent.taskId) {
      agentByTask.set(agent.taskId, { sessionId: agent.sessionId });
    }
  }

  const handleExecute = useCallback(async () => {
    setExecuting(true);
    try {
      await api.taskGroups.execute(groupId);
      void queryClient.invalidateQueries({ queryKey: ["task-groups"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Group execution started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start execution");
    } finally {
      setExecuting(false);
    }
  }, [groupId, queryClient, toast]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    try {
      await api.taskGroups.delete(groupId);
      void queryClient.invalidateQueries({ queryKey: ["task-groups"] });
      toast.success("Task group deleted");
      router.push(`/projects/${id}/groups`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete group");
    } finally {
      setDeleting(false);
    }
  }, [groupId, id, queryClient, toast, router]);

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-6 space-y-4">
          <div className="h-6 w-1/3 rounded bg-bg-sunken animate-shimmer" />
          <div className="h-4 w-2/3 rounded bg-bg-sunken animate-shimmer" />
          <div className="h-40 w-full rounded bg-bg-sunken animate-shimmer" />
        </div>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState title="Task group not found" />
      </div>
    );
  }

  const statusInfo = GROUP_STATUS[group.status];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-6 space-y-6">
        {/* Breadcrumb */}
        {group.proposalId && (
          <WorkflowBreadcrumb
            currentStage="tasks"
            projectId={id}
            proposalId={group.proposalId}
            taskGroupId={group.id}
          />
        )}

        {/* Header */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-lg font-semibold text-text-primary">{group.title}</h1>
            <Badge
              variant={statusInfo.variant}
              dot
              pulse={group.status === "executing"}
            >
              {statusInfo.label}
            </Badge>
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-text-muted">
            <span className="font-mono">#{group.id.slice(0, 8)}</span>
            <span>{relativeTime(group.createdAt)}</span>
          </div>
          {group.description && (
            <p className="mt-3 text-sm text-text-secondary leading-relaxed">
              {group.description}
            </p>
          )}
        </div>

        {/* Stats strip */}
        <Card className="px-5 py-4">
          <div className="grid grid-cols-5 gap-4">
            <Metric label="Total" value={tasks.length} />
            <Metric label="Completed" value={completedCount} accent="teal" />
            <Metric label="In Progress" value={inProgressCount} />
            <Metric label="Failed" value={failedCount} accent={failedCount > 0 ? "red" : "default"} />
            <Metric label="Open" value={openCount} />
          </div>
          {tasks.length > 0 && (
            <div className="mt-3">
              <ProgressBar
                value={percentage}
                color={failedCount > 0 ? "red" : "teal"}
              />
            </div>
          )}
        </Card>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {group.status === "open" && tasks.length > 0 && (
            <Button size="sm" onClick={handleExecute} disabled={executing}>
              {executing ? "Starting..." : "Execute All"}
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            onClick={handleDelete}
            disabled={deleting || group.status === "executing"}
          >
            {deleting ? "Deleting..." : "Delete Group"}
          </Button>
        </div>

        {/* PR link */}
        {group.prUrl && (
          <Card className="p-4 border-l-2 border-l-teal-500">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-text-primary">Pull Request</p>
                {group.branchName && (
                  <p className="mt-0.5 text-xs text-text-muted font-mono">{group.branchName}</p>
                )}
              </div>
              <a
                href={group.prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-500 transition-colors"
              >
                View PR
              </a>
            </div>
          </Card>
        )}

        {/* Task list */}
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-text-secondary">
            Tasks ({tasks.length})
          </h2>

          {tasks.length === 0 ? (
            <EmptyState title="No tasks in this group" />
          ) : (
            <div className="space-y-1.5">
              {tasks.map((task) => {
                const ts = TASK_STATUS[task.status];
                const agent = agentByTask.get(task.id);

                return (
                  <Card
                    key={task.id}
                    hover
                    className="flex items-center gap-3 px-4 py-3"
                    onClick={() => openPanel("task-detail", { taskId: task.id })}
                  >
                    <StatusDot
                      status={ts.dot}
                      pulse={task.status === "in_progress"}
                      size="sm"
                    />
                    <span className="flex-1 min-w-0 text-sm text-text-primary truncate">
                      {task.title}
                    </span>
                    {agent && (
                      <span className="flex items-center gap-1.5 text-[10px] text-teal-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse" />
                        Agent
                      </span>
                    )}
                    <Badge variant={PRIORITY_VARIANT[task.priority]} size="sm">
                      {task.priority}
                    </Badge>
                    <Badge variant={ts.variant} size="sm">
                      {task.status.replace("_", " ")}
                    </Badge>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
