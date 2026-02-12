"use client";

import { useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Zap, Check, X, Loader2, CheckCircle2, ListTodo } from "lucide-react";
import { cn } from "@/api/utils";
import { PullCommandInline } from "@/components/pull-command-card";
import { useGetWorkspaces } from "@/api/workspace";
import { useCreateTask } from "@/api/task";
import { useCreateSprint } from "@/api/sprint";
import { useProject } from "@/contexts/project-context";
import type { SprintAction } from "@/types/chat";

const PRIORITY_COLORS: Record<string, string> = {
  critical: "bg-red-500/10 text-red-400 border-red-500/20",
  high: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  medium: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  low: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
};

interface SprintActionCardProps {
  data: SprintAction;
}

export function SprintActionCard({ data }: SprintActionCardProps) {
  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const workspaceId = currentWorkspace?.id || "";
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const createTask = useCreateTask(projectId, workspaceId);
  const createSprint = useCreateSprint(workspaceId, projectId);

  const [name, setName] = useState(data.name);
  const [goal, setGoal] = useState(data.goal);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [createdSprintId, setCreatedSprintId] = useState<string | null>(null);

  const handleCreate = useCallback(async () => {
    setCreating(true);
    await new Promise((r) => setTimeout(r, 600));

    // Create each suggested task first
    const taskIds: string[] = [];
    for (const suggestedTask of data.suggestedTasks) {
      const taskId = await createTask.mutateAsync({
        title: suggestedTask.title,
        description: `Sprint task for: ${name}`,
        priority: suggestedTask.priority,
      });
      taskIds.push(taskId);
    }

    // Create the sprint with the task IDs
    const sprintId = await createSprint.mutateAsync({
      name,
      goal,
      taskIds,
      startDate: data.startDate,
      endDate: data.endDate,
    });
    setCreatedSprintId(sprintId);

    setCreating(false);
    setCreated(true);
  }, [name, goal, data, createTask, createSprint]);

  if (dismissed) {
    return (
      <div className="my-3 w-full rounded-2xl border border-muted/50 bg-muted/20 overflow-hidden px-4 py-3 opacity-60">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <X className="h-3.5 w-3.5" />
          <span>Sprint creation dismissed</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "my-3 w-full rounded-2xl border overflow-hidden transition-all duration-500 relative",
        "bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm",
        !created && "border-cyan-500/20 shadow-sm",
        created &&
          "border-emerald-500/25 shadow-[0_0_24px_oklch(0.65_0.15_160/0.06)]",
      )}
    >
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-500/10">
              <Zap className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-medium border-cyan-500/20 bg-cyan-500/5 text-cyan-400"
            >
              Create Sprint
            </Badge>
            <span className="text-[11px] text-muted-foreground/50">
              {data.startDate} - {data.endDate}
            </span>
          </div>
          {created && (
            <div className="flex items-center gap-1.5 text-emerald-500 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">Sprint created</span>
            </div>
          )}
        </div>

        {/* Reasoning */}
        <p className="text-xs text-muted-foreground/70 leading-relaxed mb-3">
          {data.reasoning}
        </p>

        {/* Sprint details */}
        <div className="rounded-xl border border-border/40 bg-background/60 overflow-hidden">
          {/* Sprint name */}
          <div className="px-3.5 py-2.5 border-b border-border/30">
            {editing ? (
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-transparent text-sm font-medium text-foreground focus:outline-none"
                placeholder="Sprint name..."
              />
            ) : (
              <p
                className={cn(
                  "text-sm font-medium",
                  created && "text-muted-foreground/70",
                )}
              >
                {name}
              </p>
            )}
          </div>

          {/* Goal */}
          <div className="px-3.5 py-2.5 border-b border-border/30">
            {editing ? (
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full bg-transparent text-xs text-muted-foreground focus:outline-none"
                placeholder="Sprint goal..."
              />
            ) : (
              <p className="text-xs text-muted-foreground/70">{goal}</p>
            )}
          </div>

          {/* Suggested tasks */}
          <div className="px-3.5 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60 mb-2">
              Suggested Tasks ({data.suggestedTasks.length})
            </p>
            <div className="space-y-1.5">
              {data.suggestedTasks.map((task, i) => (
                <div key={i} className="flex items-center gap-2">
                  <ListTodo className="h-3 w-3 text-muted-foreground/40 shrink-0" />
                  <span className="text-xs text-muted-foreground flex-1">
                    {task.title}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] px-1.5 py-0 font-medium shrink-0",
                      PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium,
                    )}
                  >
                    {task.priority}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Pull command after creation */}
      {created && createdSprintId && (
        <div className="relative border-t border-border/30 px-4 py-3 bg-white/[0.01]">
          <PullCommandInline type="sprint" id={createdSprintId} />
        </div>
      )}

      {/* Action buttons */}
      {!created && (
        <div className="relative border-t border-border/30 px-4 py-3 flex items-center gap-2 bg-white/[0.01]">
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={creating || !name.trim()}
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
            Create Sprint
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing(!editing)}
            className="h-8 px-3 text-xs font-medium rounded-xl border-border/50"
          >
            {editing ? "Done" : "Edit"}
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
