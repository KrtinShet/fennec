"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useTask, useTaskDependencies } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { Badge, Button, PluginSelector, StatusDot } from "@/components/ui";
import { MarkdownRenderer } from "@/components/artifacts/markdown-renderer";
import { usePlugins } from "@/hooks/use-queries";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const STATUS_BADGE_VARIANT: Record<TaskStatus, "default" | "red" | "teal" | "muted" | "outline"> = {
  open: "outline",
  assigned: "default",
  in_progress: "teal",
  review: "default",
  done: "muted",
  closed: "muted",
};

const STATUS_DOT_MAP: Record<TaskStatus, "pending" | "active" | "idle" | "completed" | "default"> = {
  open: "pending",
  assigned: "idle",
  in_progress: "active",
  review: "idle",
  done: "completed",
  closed: "completed",
};

const PRIORITY_VARIANT: Record<TaskPriority, "default" | "red" | "muted"> = {
  high: "red",
  medium: "default",
  low: "muted",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function TaskDetailPanel(props: Record<string, unknown>) {
  const taskId = props.taskId as string | undefined;
  const queryClient = useQueryClient();
  const { closePanel, openPanel } = usePanelState();
  const toast = useToast();

  // Fetch task data from API
  const { data: fetchedTask, isLoading } = useTask(taskId ?? "");
  const { data: deps } = useTaskDependencies(taskId ?? "");
  const { data: plugins } = usePlugins();

  // Merge props with fetched data (fetched takes precedence when available)
  const task: Partial<Task> | undefined = fetchedTask ?? (taskId ? undefined : {
    title: props.title as string | undefined,
    status: props.status as TaskStatus | undefined,
    priority: props.priority as TaskPriority | undefined,
    description: props.description as string | undefined,
  } as Partial<Task>);

  // Edit mode state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editAcceptanceCriteria, setEditAcceptanceCriteria] = useState("");
  const [editAgentPlugin, setEditAgentPlugin] = useState<string | null>(null);
  const [editRuntimePlugin, setEditRuntimePlugin] = useState<string | null>(null);
  const [editWorkspacePlugin, setEditWorkspacePlugin] = useState<string | null>(null);

  // Action state
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [markingDone, setMarkingDone] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Sync edit fields when task data loads
  useEffect(() => {
    if (task) {
      setEditTitle(task.title ?? "");
      setEditDescription(task.description ?? "");
      setEditPriority(task.priority ?? "medium");
      setEditAcceptanceCriteria(task.acceptanceCriteria ?? "");
      setEditAgentPlugin(task.agentPlugin ?? null);
      setEditRuntimePlugin(task.runtimePlugin ?? null);
      setEditWorkspacePlugin(task.workspacePlugin ?? null);
    }
  }, [task?.title, task?.description, task?.priority, task?.acceptanceCriteria, task?.agentPlugin, task?.runtimePlugin, task?.workspacePlugin]);

  const clearMessages = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const handleSave = useCallback(async () => {
    if (!taskId || !editTitle.trim()) return;
    setSaving(true);
    clearMessages();
    try {
      await api.tasks.update(taskId, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        priority: editPriority,
        acceptanceCriteria: editAcceptanceCriteria.trim() || null,
        agentPlugin: editAgentPlugin,
        runtimePlugin: editRuntimePlugin,
        workspacePlugin: editWorkspacePlugin,
      } as Partial<Task>);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setEditing(false);
      setSuccess("Task updated");
      toast.success("Task updated");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }, [taskId, editTitle, editDescription, editPriority, editAcceptanceCriteria, editAgentPlugin, editRuntimePlugin, editWorkspacePlugin, queryClient, clearMessages]);

  const handleExecute = useCallback(async () => {
    if (!taskId) return;
    setExecuting(true);
    clearMessages();
    try {
      await api.tasks.execute(taskId);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setSuccess("Execution started");
      toast.success("Execution started");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to execute";
      setError(msg);
      toast.error(msg);
    } finally {
      setExecuting(false);
    }
  }, [taskId, queryClient, clearMessages]);

  const handleCancelExecution = useCallback(async () => {
    if (!taskId) return;
    setCancelling(true);
    clearMessages();
    try {
      await api.tasks.cancelExecution(taskId);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setSuccess("Execution cancelled");
      toast.success("Execution cancelled");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to cancel";
      setError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  }, [taskId, queryClient, clearMessages, toast]);

  const handleMarkDone = useCallback(async () => {
    if (!taskId) return;
    setMarkingDone(true);
    clearMessages();
    try {
      await api.tasks.update(taskId, { status: "done" } as Partial<Task>);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setSuccess("Marked as done");
      toast.success("Marked as done");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update status";
      setError(msg);
      toast.error(msg);
    } finally {
      setMarkingDone(false);
    }
  }, [taskId, queryClient, clearMessages]);

  const handleClose = useCallback(async () => {
    if (!taskId) return;
    setClosing(true);
    clearMessages();
    try {
      await api.tasks.update(taskId, { status: "closed" } as Partial<Task>);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      closePanel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to close task");
    } finally {
      setClosing(false);
    }
  }, [taskId, queryClient, clearMessages, closePanel]);

  const handleCancelEdit = useCallback(() => {
    setEditing(false);
    clearMessages();
    if (task) {
      setEditTitle(task.title ?? "");
      setEditDescription(task.description ?? "");
      setEditPriority(task.priority ?? "medium");
      setEditAcceptanceCriteria(task.acceptanceCriteria ?? "");
      setEditAgentPlugin(task.agentPlugin ?? null);
      setEditRuntimePlugin(task.runtimePlugin ?? null);
      setEditWorkspacePlugin(task.workspacePlugin ?? null);
    }
  }, [task, clearMessages]);

  // No task selected
  if (!taskId) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-text-muted">
        No task selected
      </div>
    );
  }

  // Loading
  if (isLoading && !task) {
    return (
      <div className="flex flex-col gap-4 p-5">
        <div className="h-5 w-3/4 animate-pulse rounded bg-bg-sunken" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-bg-sunken" />
        <div className="h-20 w-full animate-pulse rounded bg-bg-sunken" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-text-muted">
        Task not found
      </div>
    );
  }

  const status = task.status ?? "open";
  const priority = task.priority ?? "medium";
  const canExecute = status === "open" || status === "assigned";
  const canMarkDone = status !== "done" && status !== "closed";

  return (
    <div className="flex flex-col gap-4 p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              autoFocus
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-1.5 text-sm font-semibold text-text-primary outline-none focus:border-teal-500/50 transition-colors"
            />
          ) : (
            <h3 className="text-sm font-semibold text-text-primary">{task.title}</h3>
          )}
          <span className="text-[10px] text-text-muted font-mono">#{taskId.slice(0, 8)}</span>
        </div>
        <button
          type="button"
          onClick={closePanel}
          className="shrink-0 rounded p-1 text-text-muted hover:text-text-secondary hover:bg-bg-sunken transition-colors"
          aria-label="Close"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
        </button>
      </div>

      {/* Status + Priority badges */}
      <div className="flex items-center gap-2">
        <Badge variant={STATUS_BADGE_VARIANT[status]} dot>
          <StatusDot status={STATUS_DOT_MAP[status]} pulse={status === "in_progress"} size="sm" />
          {status.replace("_", " ")}
        </Badge>
        {editing ? (
          <div className="flex items-center gap-1">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setEditPriority(p.value)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  editPriority === p.value
                    ? p.value === "high"
                      ? "bg-fennec-red-500/20 text-fennec-red-300 border border-fennec-red-500/30"
                      : p.value === "medium"
                        ? "bg-text-secondary/15 text-text-secondary border border-text-secondary/30"
                        : "bg-bg-sunken text-text-secondary border border-border-subtle"
                    : "text-text-muted hover:text-text-secondary hover:bg-bg-sunken border border-transparent"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        ) : (
          <Badge variant={PRIORITY_VARIANT[priority]}>{priority}</Badge>
        )}
        {task.workflowType && (
          <Badge variant="outline">{task.workflowType}</Badge>
        )}
      </div>

      {/* Description */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          Description
        </label>
        {editing ? (
          <textarea
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            rows={4}
            placeholder="Task description..."
            className="w-full resize-none rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-xs text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors leading-relaxed"
          />
        ) : task.description ? (
          <div className="text-xs">
            <MarkdownRenderer content={task.description} />
          </div>
        ) : (
          <p className="text-xs text-text-muted italic">No description</p>
        )}
      </div>

      {/* Acceptance Criteria */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
          Acceptance Criteria
        </label>
        {editing ? (
          <textarea
            value={editAcceptanceCriteria}
            onChange={(e) => setEditAcceptanceCriteria(e.target.value)}
            rows={3}
            placeholder="Define when this task is complete..."
            className="w-full resize-none rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-xs text-text-primary placeholder-text-muted/30 outline-none focus:border-teal-500/50 transition-colors leading-relaxed"
          />
        ) : task.acceptanceCriteria ? (
          <div className="text-xs">
            <MarkdownRenderer content={task.acceptanceCriteria} />
          </div>
        ) : (
          <p className="text-xs text-text-muted italic">None defined</p>
        )}
      </div>

      {/* Plugin Overrides */}
      {editing && plugins && (Object.keys(plugins).length > 0) ? (
        <div className="border-t border-border-default pt-3">
          <label className="mb-2 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Plugin Overrides
          </label>
          <div className="space-y-2">
            <PluginSelector label="Agent" slot="agent" plugins={plugins["agent"]} value={editAgentPlugin} onChange={setEditAgentPlugin} />
            <PluginSelector label="Runtime" slot="runtime" plugins={plugins["runtime"]} value={editRuntimePlugin} onChange={setEditRuntimePlugin} />
            <PluginSelector label="Workspace" slot="workspace" plugins={plugins["workspace"]} value={editWorkspacePlugin} onChange={setEditWorkspacePlugin} />
          </div>
        </div>
      ) : !editing && (task.agentPlugin || task.runtimePlugin || task.workspacePlugin) ? (
        <div className="border-t border-border-default pt-3">
          <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Plugin Overrides
          </label>
          <div className="flex flex-wrap gap-1.5">
            {task.agentPlugin && (
              <span className="rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300">
                Agent: {task.agentPlugin}
              </span>
            )}
            {task.runtimePlugin && (
              <span className="rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300">
                Runtime: {task.runtimePlugin}
              </span>
            )}
            {task.workspacePlugin && (
              <span className="rounded-md bg-teal-500/15 px-2 py-0.5 text-[11px] font-medium text-teal-300">
                Workspace: {task.workspacePlugin}
              </span>
            )}
          </div>
        </div>
      ) : null}

      {/* Dependencies */}
      {deps && (deps.dependsOn.length > 0 || deps.blockedBy.length > 0) && (
        <div className="border-t border-border-default pt-3">
          {deps.dependsOn.length > 0 && (
            <div className="mb-2">
              <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                Depends On
              </label>
              <div className="space-y-1">
                {deps.dependsOn.map((dep) => (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => { closePanel(); setTimeout(() => openPanel("task-detail", { taskId: dep.id }), 100); }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-bg-sunken transition-colors"
                  >
                    <StatusDot status={STATUS_DOT_MAP[dep.status]} size="sm" />
                    <span className="text-xs text-text-secondary truncate">{dep.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {deps.blockedBy.length > 0 && (
            <div>
              <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
                Blocks
              </label>
              <div className="space-y-1">
                {deps.blockedBy.map((dep) => (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => { closePanel(); setTimeout(() => openPanel("task-detail", { taskId: dep.id }), 100); }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-bg-sunken transition-colors"
                  >
                    <StatusDot status={STATUS_DOT_MAP[dep.status]} size="sm" />
                    <span className="text-xs text-text-secondary truncate">{dep.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SDLC Context */}
      {task.groupId && (
        <div className="border-t border-border-default pt-3">
          <label className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-text-muted">
            Context
          </label>
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
              <span className="text-text-secondary">Task Group</span>
              <span className="font-mono text-text-muted/60">{task.groupId.slice(0, 8)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Timestamps */}
      {task.createdAt && (
        <div className="flex flex-col gap-1 border-t border-border-default pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-text-muted">Created</span>
            <span className="text-[10px] text-text-secondary">{formatDate(task.createdAt)}</span>
          </div>
          {task.updatedAt && task.updatedAt !== task.createdAt && (
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-text-muted">Updated</span>
              <span className="text-[10px] text-text-secondary">{formatDate(task.updatedAt)}</span>
            </div>
          )}
          {task.assignedTo && (
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-text-muted">Assigned</span>
              <span className="text-[10px] text-text-secondary font-mono">{task.assignedTo}</span>
            </div>
          )}
        </div>
      )}

      {/* Feedback */}
      {error && <p className="text-xs text-fennec-red-400">{error}</p>}
      {success && <p className="text-xs text-teal-400">{success}</p>}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border-default pt-3">
        {editing ? (
          <>
            <Button
              size="sm"
              disabled={saving || !editTitle.trim()}
              onClick={() => void handleSave()}
            >
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleCancelEdit}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => { clearMessages(); setEditing(true); }}>
              Edit
            </Button>
            {canExecute && (
              <Button
                size="sm"
                variant="secondary"
                disabled={executing}
                onClick={() => void handleExecute()}
              >
                {executing ? "Starting..." : "Execute"}
              </Button>
            )}
            {status === "in_progress" && (
              <Button
                size="sm"
                variant="danger"
                disabled={cancelling}
                onClick={() => void handleCancelExecution()}
              >
                {cancelling ? "Cancelling..." : "Cancel Execution"}
              </Button>
            )}
            {canMarkDone && (
              <Button
                size="sm"
                variant="ghost"
                disabled={markingDone}
                onClick={() => void handleMarkDone()}
              >
                {markingDone ? "Updating..." : "Mark Done"}
              </Button>
            )}
            {status !== "closed" && (
              <Button
                size="sm"
                variant="danger"
                disabled={closing}
                onClick={() => void handleClose()}
              >
                {closing ? "Closing..." : "Close"}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
