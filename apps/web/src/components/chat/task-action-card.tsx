"use client";

import { useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ListTodo,
  Check,
  X,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/api/utils";
import { PullCommandInline } from "@/components/pull-command-card";
import { useGetWorkspaces } from "@/api/workspace";
import { useCreateTask } from "@/api/task";
import { useProject } from "@/contexts/project-context";
import type { TaskAction } from "@/types/chat";
import type { TaskPriority } from "@/types/task";

const PRIORITY_OPTIONS: {
  value: TaskPriority;
  label: string;
  color: string;
}[] = [
  {
    value: "critical",
    label: "Critical",
    color: "bg-red-500/10 text-red-400 border-red-500/20",
  },
  {
    value: "high",
    label: "High",
    color: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  },
  {
    value: "medium",
    label: "Medium",
    color: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  },
  {
    value: "low",
    label: "Low",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
];

interface TaskActionCardProps {
  data: TaskAction;
}

export function TaskActionCard({ data }: TaskActionCardProps) {
  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const workspaceId = currentWorkspace?.id || "";
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const createTask = useCreateTask(projectId, workspaceId);

  const [title, setTitle] = useState(data.title);
  const [description, setDescription] = useState(data.description);
  const [priority, setPriority] = useState<TaskPriority>(data.priority);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [createdTaskId, setCreatedTaskId] = useState<string | null>(null);

  const handleCreate = useCallback(async () => {
    setCreating(true);
    // Short delay to simulate API call
    await new Promise((r) => setTimeout(r, 500));
    const taskId = await createTask.mutateAsync({
      title,
      description,
      priority,
    });
    setCreatedTaskId(taskId);
    setCreating(false);
    setCreated(true);
  }, [title, description, priority, createTask]);

  const priorityConfig =
    PRIORITY_OPTIONS.find((p) => p.value === priority) || PRIORITY_OPTIONS[2];

  if (dismissed) {
    return (
      <div className="my-3 w-full rounded-2xl border border-muted/50 bg-muted/20 overflow-hidden px-4 py-3 opacity-60">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <X className="h-3.5 w-3.5" />
          <span>Task creation dismissed</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "my-3 w-full rounded-2xl border overflow-hidden transition-all duration-500 relative",
        "bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm",
        !created && "border-orange-500/20 shadow-sm",
        created &&
          "border-emerald-500/25 shadow-[0_0_24px_oklch(0.65_0.15_160/0.06)]",
      )}
    >
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-500/10">
              <ListTodo className="h-3.5 w-3.5 text-orange-400" />
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-medium border-orange-500/20 bg-orange-500/5 text-orange-400"
            >
              Create Task
            </Badge>
          </div>
          {created && (
            <div className="flex items-center gap-1.5 text-emerald-500 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">Task created</span>
            </div>
          )}
        </div>

        {/* Reasoning text */}
        <p className="text-xs text-muted-foreground/70 leading-relaxed mb-3">
          {data.reasoning}
        </p>

        {/* Task details */}
        <div className="rounded-xl border border-border/40 bg-background/60 overflow-hidden">
          {/* Task title */}
          <div className="px-3.5 py-2.5 border-b border-border/30">
            {editing ? (
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-transparent text-sm font-medium text-foreground focus:outline-none"
                placeholder="Task title..."
              />
            ) : (
              <p
                className={cn(
                  "text-sm font-medium",
                  created && "text-muted-foreground/70",
                )}
              >
                {title}
              </p>
            )}
          </div>

          {/* Description */}
          <div className="px-3.5 py-2.5 border-b border-border/30">
            {editing ? (
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-transparent text-xs text-muted-foreground leading-relaxed focus:outline-none resize-none min-h-[48px]"
                placeholder="Task description..."
                rows={2}
              />
            ) : (
              <p className="text-xs text-muted-foreground/70 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          {/* Priority and tags */}
          <div className="px-3.5 py-2.5 flex items-center gap-2 flex-wrap">
            {editing ? (
              <div className="flex items-center gap-1.5">
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setPriority(opt.value)}
                    className={cn(
                      "rounded-lg px-2 py-1 text-[11px] font-medium border transition-colors",
                      priority === opt.value
                        ? opt.color
                        : "border-border/40 text-muted-foreground/50 hover:bg-accent/30",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] px-1.5 py-0 font-medium",
                  priorityConfig.color,
                )}
              >
                {priorityConfig.label}
              </Badge>
            )}
            {data.tags.map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="text-[10px] font-mono bg-muted/60"
              >
                {tag}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      {/* Pull command after creation */}
      {created && createdTaskId && (
        <div className="relative border-t border-border/30 px-4 py-3 bg-white/[0.01]">
          <PullCommandInline type="task" id={createdTaskId} />
        </div>
      )}

      {/* Action buttons */}
      {!created && (
        <div className="relative border-t border-border/30 px-4 py-3 flex items-center gap-2 bg-white/[0.01]">
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={creating || !title.trim()}
            className={cn(
              "h-8 px-4 text-xs font-medium rounded-xl transition-all duration-200",
              "bg-emerald-600 text-white hover:bg-emerald-500 hover:shadow-md active:scale-[0.97]",
            )}
          >
            {creating ? (
              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            ) : (
              <Check className="mr-1.5 h-3 w-3" />
            )}
            Create Task
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing(!editing)}
            className="h-8 px-3 text-xs font-medium rounded-xl border-border/50"
          >
            {editing ? (
              <>
                <ChevronUp className="mr-1 h-3 w-3" />
                Done Editing
              </>
            ) : (
              <>
                <ChevronDown className="mr-1 h-3 w-3" />
                Edit
              </>
            )}
          </Button>

          <div className="flex-1" />

          <Button
            size="sm"
            variant="ghost"
            onClick={() => setDismissed(true)}
            disabled={creating}
            className="h-8 px-3 text-xs font-medium text-muted-foreground/60 rounded-xl hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="mr-1 h-3 w-3" />
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}
