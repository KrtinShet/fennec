"use client";

import { useState, useCallback, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Check,
  X,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronRight,
  ListTodo,
  Pencil,
  AlertTriangle,
  ChevronDown,
  DollarSign,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/contexts/workspace-context";
import { useCreateTask, useUpdateTask } from "@/api/task";
import { useGetSprints, useCreateSprint, useStartSprint } from "@/api/sprint";
import { useProject } from "@/contexts/project-context";
import type { TaskProposal, TaskProposalTask } from "@/types/chat";
import type { TaskPriority } from "@/types/task";

const complexityToPriority: Record<string, TaskPriority> = {
  small: "low",
  medium: "medium",
  large: "high",
};

const complexityConfig = {
  small: {
    label: "S",
    fullLabel: "Small",
    className:
      "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    dot: "bg-emerald-400",
  },
  medium: {
    label: "M",
    fullLabel: "Medium",
    className:
      "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    dot: "bg-amber-400",
  },
  large: {
    label: "L",
    fullLabel: "Large",
    className:
      "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    dot: "bg-rose-400",
  },
};

type TaskCardAction = "pending" | "approved" | "dismissed";

function TaskCard({
  task,
  globalDismissed,
  index,
}: {
  task: TaskProposalTask;
  globalDismissed: boolean;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [action, setAction] = useState<TaskCardAction>("pending");
  const complexity =
    complexityConfig[task.complexity] || complexityConfig.medium;
  const muted = globalDismissed || action === "dismissed";

  return (
    <div
      className={cn(
        "rounded-xl border overflow-hidden transition-all duration-300",
        muted
          ? "border-border/30 bg-background/30 opacity-50"
          : action === "approved"
            ? "border-emerald-500/25 bg-emerald-500/[0.03]"
            : "border-border/40 bg-background/60 backdrop-blur-sm",
        expanded && !muted && "border-border/60",
      )}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {/* Orange left accent */}
      <div className="flex">
        <div
          className={cn(
            "w-[3px] shrink-0 transition-colors duration-300",
            muted
              ? "bg-muted-foreground/10"
              : action === "approved"
                ? "bg-emerald-500/50"
                : "bg-orange-500/50",
          )}
        />
        <div className="flex-1 min-w-0">
          <button
            className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-accent/30"
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200",
                expanded && "rotate-90",
              )}
            />
            <span
              className={cn(
                "flex-1 text-[13px] font-medium",
                muted && "line-through text-muted-foreground/60",
              )}
            >
              {task.title}
            </span>
            {task.cost_estimate_usd != null && (
              <span className="text-[11px] text-muted-foreground/50 font-mono tabular-nums shrink-0">
                ${task.cost_estimate_usd.toFixed(2)}
              </span>
            )}
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-1.5 py-0 font-medium gap-1 shrink-0",
                complexity.className,
              )}
            >
              <span
                className={cn(
                  "inline-block h-1.5 w-1.5 rounded-full",
                  complexity.dot,
                )}
              />
              {complexity.fullLabel}
            </Badge>
          </button>

          {/* Accordion content */}
          <div
            className={cn(
              "grid transition-all duration-300 ease-in-out",
              expanded
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="overflow-hidden">
              <div className="border-t border-border/30 px-3.5 py-3 space-y-3">
                {task.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {task.description}
                  </p>
                )}
                {task.acceptance_criteria?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
                      Acceptance Criteria
                    </p>
                    <ul className="space-y-1">
                      {task.acceptance_criteria.map((criterion, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-muted-foreground"
                        >
                          <div className="mt-[5px] h-3 w-3 shrink-0 rounded border border-muted-foreground/20 bg-white/[0.02]" />
                          <span className="leading-relaxed">{criterion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {task.depends_on?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
                      Dependencies
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {task.depends_on.map((dep, i) => (
                        <Badge
                          key={i}
                          variant="secondary"
                          className="text-[10px] font-mono bg-muted/60"
                        >
                          {dep}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Per-task action buttons */}
                {!globalDismissed && action === "pending" && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAction("approved");
                      }}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 transition-colors hover:bg-emerald-500/20"
                    >
                      <Check className="h-3 w-3" />
                      Approve
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpanded(false);
                      }}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-muted-foreground/70 transition-colors hover:bg-accent/40"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAction("dismissed");
                      }}
                      className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-red-400/70 transition-colors hover:bg-red-500/10"
                    >
                      <X className="h-3 w-3" />
                      Dismiss
                    </button>
                  </div>
                )}
                {action === "approved" && (
                  <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-medium pt-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approved
                  </div>
                )}
                {action === "dismissed" && (
                  <div className="flex items-center gap-1.5 text-muted-foreground/50 text-[11px] font-medium pt-1">
                    <XCircle className="h-3.5 w-3.5" />
                    Dismissed
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TaskProposalCardProps {
  proposal: TaskProposal;
  threadId: string;
}

export function TaskProposalCard({
  proposal,
  threadId: _threadId,
}: TaskProposalCardProps) {
  const { currentWorkspace } = useWorkspace();
  const workspaceId = currentWorkspace?.id || "";
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";
  const createTask = useCreateTask(projectId, workspaceId);
  const updateTask = useUpdateTask(projectId);
  const createSprint = useCreateSprint(projectId);
  const startSprint = useStartSprint(projectId);
  const { sprints } = useGetSprints(projectId);

  const [allApproved, setAllApproved] = useState(false);
  const [allRejected, setAllRejected] = useState(false);
  const [approving, setApproving] = useState(false);
  const [sprintOpen, setSprintOpen] = useState(false);
  const [createdCount, setCreatedCount] = useState(0);

  const tasks = useMemo(() => proposal.tasks || [], [proposal.tasks]);
  const totalCost = tasks.reduce(
    (sum, t) => sum + (t.cost_estimate_usd ?? 0),
    0,
  );
  const isResolved = allApproved || allRejected;

  const handleApproveAll = useCallback(async () => {
    setApproving(true);
    try {
      let sprintId: string | undefined;

      // If sprint workflow, create the sprint first
      if (proposal.workflow === "sprint" && proposal.sprint) {
        const sprintResult = await createSprint.mutateAsync({
          name: proposal.sprint.name,
          goal: proposal.sprint.goal,
          taskIds: [],
          startDate: new Date().toISOString(),
          endDate: new Date(
            Date.now() + 14 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        });
        sprintId = (sprintResult as { id: string }).id;
      }

      // Create all tasks (without dependencies first to get IDs)
      const titleToId = new Map<string, string>();
      for (const task of tasks) {
        const created = await createTask.mutateAsync({
          title: task.title,
          description: task.description || "",
          priority: complexityToPriority[task.complexity] || "medium",
          acceptanceCriteria: task.acceptance_criteria?.join("\n"),
          sprintId,
        });
        titleToId.set(task.title, created.id);
      }

      // Resolve and patch dependencies
      for (const task of tasks) {
        if (task.depends_on && task.depends_on.length > 0) {
          const taskId = titleToId.get(task.title);
          const resolvedDeps = task.depends_on
            .map((dep) => titleToId.get(dep))
            .filter(Boolean) as string[];
          if (taskId && resolvedDeps.length > 0) {
            await updateTask.mutateAsync({
              id: taskId,
              updates: { dependencies: resolvedDeps } as Record<
                string,
                unknown
              >,
            });
          }
        }
      }

      // If sprint workflow, start the sprint
      if (sprintId) {
        await startSprint.mutateAsync(sprintId);
      }

      setCreatedCount(tasks.length);
      setAllApproved(true);
    } finally {
      setApproving(false);
    }
  }, [tasks, createTask, createSprint, startSprint, updateTask, proposal]);

  const handleRejectAll = () => {
    setAllRejected(true);
  };

  return (
    <div
      className={cn(
        "my-3 w-full rounded-2xl border overflow-hidden transition-all duration-500 relative",
        "bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm",
        !isResolved && "border-primary/15 shadow-sm",
        allApproved &&
          "border-emerald-500/25 shadow-[0_0_24px_oklch(0.65_0.15_160/0.06)]",
        allRejected && "border-muted/50 bg-muted/20",
      )}
    >
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10">
              <ListTodo className="h-3.5 w-3.5 text-primary/70" />
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-medium border-border/40 bg-background/50"
            >
              Task Proposal
            </Badge>
            <span className="text-[11px] text-muted-foreground/50 font-medium">
              {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
            </span>
            {totalCost > 0 && (
              <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground/50 font-mono tabular-nums">
                <DollarSign className="h-3 w-3" />
                {totalCost.toFixed(2)} est.
              </span>
            )}
          </div>
          {allApproved && (
            <div className="flex items-center gap-1.5 text-emerald-500 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">
                {createdCount} {createdCount === 1 ? "task" : "tasks"} created
              </span>
            </div>
          )}
          {allRejected && (
            <div className="flex items-center gap-1.5 text-muted-foreground animate-fade-in">
              <XCircle className="h-4 w-4" />
              <span className="text-xs font-medium">Dismissed</span>
            </div>
          )}
        </div>
        <p
          className={cn(
            "text-sm font-medium leading-relaxed transition-all duration-300",
            allRejected && "line-through text-muted-foreground/60",
          )}
        >
          {proposal.summary}
        </p>
        {proposal.sprint && (
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/[0.04] px-3 py-2">
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-primary/30 text-primary"
            >
              Sprint
            </Badge>
            <span className="text-xs font-medium">{proposal.sprint.name}</span>
            <span className="text-[11px] text-muted-foreground/60">—</span>
            <span className="text-[11px] text-muted-foreground/70">
              {proposal.sprint.goal}
            </span>
          </div>
        )}
      </div>

      {/* Task list */}
      <div className="relative px-4 pb-3 space-y-2">
        {tasks.map((task, i) => (
          <TaskCard
            key={i}
            task={task}
            globalDismissed={allRejected}
            index={i}
          />
        ))}
      </div>

      {/* Open questions */}
      {proposal.open_questions &&
        proposal.open_questions.length > 0 &&
        !isResolved && (
          <div className="relative mx-4 mb-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-3.5 py-2.5">
            <div className="flex items-center gap-2 mb-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                Open Questions
              </span>
            </div>
            <ul className="space-y-1">
              {proposal.open_questions.map((q, i) => (
                <li
                  key={i}
                  className="text-xs text-amber-300/80 leading-relaxed flex gap-2"
                >
                  <span className="text-amber-400/50 shrink-0">{i + 1}.</span>
                  {q}
                </li>
              ))}
            </ul>
          </div>
        )}

      {/* Bottom action bar */}
      {!isResolved && (
        <div className="relative border-t border-border/30 px-4 py-3 flex items-center gap-2 bg-white/[0.01]">
          <Button
            size="sm"
            onClick={handleApproveAll}
            disabled={approving}
            className={cn(
              "h-8 px-4 text-xs font-medium rounded-xl transition-all duration-200",
              "bg-emerald-600 text-white hover:bg-emerald-500 hover:shadow-md active:scale-[0.97]",
            )}
          >
            {approving ? (
              <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
            ) : (
              <Check className="mr-1.5 h-3 w-3" />
            )}
            Approve All
          </Button>

          {/* Add to Sprint dropdown */}
          <div className="relative">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSprintOpen(!sprintOpen)}
              className="h-8 px-3 text-xs font-medium rounded-xl border-border/50"
            >
              Add to Sprint
              <ChevronDown
                className={cn(
                  "ml-1 h-3 w-3 transition-transform",
                  sprintOpen && "rotate-180",
                )}
              />
            </Button>
            {sprintOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setSprintOpen(false)}
                />
                <div className="absolute bottom-full left-0 mb-1 z-50 min-w-[200px] rounded-xl border border-border bg-popover p-1 shadow-lg">
                  {sprints.length === 0 ? (
                    <div className="px-3 py-1.5 text-xs text-muted-foreground/50">
                      No sprints available
                    </div>
                  ) : (
                    sprints.map((sprint) => (
                      <button
                        key={sprint.id}
                        onClick={() => setSprintOpen(false)}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                      >
                        {sprint.name}
                      </button>
                    ))
                  )}
                  <div className="border-t border-border/50 my-1" />
                  <button
                    onClick={() => setSprintOpen(false)}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-muted-foreground/60 hover:bg-accent hover:text-foreground transition-colors"
                  >
                    + New Sprint
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="flex-1" />

          <Button
            size="sm"
            variant="ghost"
            onClick={handleRejectAll}
            disabled={approving}
            className={cn(
              "h-8 px-3 text-xs font-medium text-muted-foreground/60 rounded-xl transition-all duration-200",
              "hover:bg-destructive/10 hover:text-destructive active:scale-[0.97]",
            )}
          >
            <X className="mr-1 h-3 w-3" />
            Dismiss All
          </Button>
        </div>
      )}
    </div>
  );
}
