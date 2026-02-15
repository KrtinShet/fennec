"use client";

import { useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Rocket,
  Check,
  Loader2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Hash,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetWorkspaces } from "@/api/workspace";
import { useProject } from "@/contexts/project-context";
import { useCreateSprint } from "@/api/sprint";
import type {
  SprintPlan,
  SprintPlanMilestone,
  SprintPlanTask,
} from "@/types/chat";

const PRIORITY_COLORS: Record<string, { bg: string; text: string }> = {
  critical: { bg: "bg-red-500/10 border-red-500/20", text: "text-red-400" },
  high: {
    bg: "bg-orange-500/10 border-orange-500/20",
    text: "text-orange-400",
  },
  medium: {
    bg: "bg-yellow-500/10 border-yellow-500/20",
    text: "text-yellow-400",
  },
  low: { bg: "bg-zinc-500/10 border-zinc-500/20", text: "text-zinc-400" },
};

const COMPLEXITY_CONFIG = {
  small: {
    label: "S",
    className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  },
  medium: {
    label: "M",
    className: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  },
  large: {
    label: "L",
    className: "bg-rose-500/10 text-rose-400 border-rose-500/20",
  },
};

function PlanTask({ task }: { task: SprintPlanTask }) {
  const priority = PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.medium;
  const complexity =
    COMPLEXITY_CONFIG[task.complexity] || COMPLEXITY_CONFIG.medium;

  return (
    <div className="flex items-center gap-2 py-1.5 px-3 rounded-lg hover:bg-accent/20 transition-colors">
      <span className="text-xs text-muted-foreground flex-1 min-w-0 truncate">
        {task.title}
      </span>
      {task.tags.length > 0 && (
        <div className="flex gap-1 shrink-0">
          {task.tags.slice(0, 2).map((tag, i) => (
            <span
              key={i}
              className="text-[9px] px-1.5 py-0.5 rounded-full bg-muted/60 text-muted-foreground/60"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
      <Badge
        variant="outline"
        className={cn(
          "text-[10px] px-1.5 py-0 font-medium shrink-0",
          priority.bg,
          priority.text,
        )}
      >
        {task.priority}
      </Badge>
      <Badge
        variant="outline"
        className={cn(
          "text-[10px] px-1.5 py-0 font-medium shrink-0",
          complexity.className,
        )}
      >
        {complexity.label}
      </Badge>
      <span className="text-[10px] text-muted-foreground/50 font-mono tabular-nums shrink-0 w-8 text-right">
        {task.estimatedHours}h
      </span>
    </div>
  );
}

function MilestoneSection({
  milestone,
  defaultOpen,
}: {
  milestone: SprintPlanMilestone;
  defaultOpen: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-border/40 bg-background/60 overflow-hidden">
      <button
        className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/30"
        onClick={() => setExpanded(!expanded)}
      >
        <ChevronRight
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200",
            expanded && "rotate-90",
          )}
        />
        <span className="text-xs font-semibold flex-1">{milestone.name}</span>
        <span className="text-[10px] text-muted-foreground/50">
          {milestone.tasks.length} tasks
        </span>
      </button>
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          expanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t border-border/30 py-1">
            {milestone.tasks.map((task, i) => (
              <PlanTask key={i} task={task} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface SprintPlanCardProps {
  plan: SprintPlan;
  onAdjust?: () => void;
  onCreate?: () => void;
}

export function SprintPlanCard({
  plan,
  onAdjust,
  onCreate,
}: SprintPlanCardProps) {
  const { workspaces } = useGetWorkspaces();
  const currentWorkspace = workspaces[0] ?? null;
  const workspaceId = currentWorkspace?.id || "";
  const { currentProject } = useProject();
  const projectId = currentProject?.id || "";

  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(false);
  const [createdSprintId, setCreatedSprintId] = useState<string | null>(null);

  // Priority breakdown
  const allTasks = plan.milestones.flatMap((m) => m.tasks);
  const priorityCounts = allTasks.reduce(
    (acc, t) => {
      acc[t.priority] = (acc[t.priority] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const priorityBreakdown = ["critical", "high", "medium", "low"]
    .filter((p) => priorityCounts[p])
    .map((p) => `${priorityCounts[p]} ${p}`)
    .join(" \u00b7 ");

  const createSprintMutation = useCreateSprint(workspaceId, projectId);

  const handleCreate = useCallback(async () => {
    setCreating(true);
    try {
      const sprint = await createSprintMutation.mutateAsync({
        name: plan.sprintName,
        goal: plan.goal,
        taskIds: [],
        startDate: plan.startDate,
        endDate: plan.endDate,
      });
      setCreatedSprintId(sprint?.id ?? "");
      setCreated(true);
      onCreate?.();
    } finally {
      setCreating(false);
    }
  }, [plan, createSprintMutation, onCreate]);

  return (
    <div
      className={cn(
        "my-3 w-full rounded-2xl border overflow-hidden transition-all duration-500 relative",
        "bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm",
        !created && "border-violet-500/20 shadow-sm",
        created &&
          "border-emerald-500/25 shadow-[0_0_24px_oklch(0.65_0.15_160/0.06)]",
      )}
    >
      <div className="absolute inset-0 rounded-2xl pointer-events-none bg-gradient-to-br from-white/[0.03] to-transparent" />

      {/* Header */}
      <div className="relative px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-500/10">
              <Rocket className="h-3.5 w-3.5 text-violet-400" />
            </div>
            <Badge
              variant="outline"
              className="text-[11px] font-medium border-violet-500/20 bg-violet-500/5 text-violet-400"
            >
              Sprint Plan
            </Badge>
            <span className="text-[11px] text-muted-foreground/50">
              {plan.startDate} - {plan.endDate}
            </span>
          </div>
          {created && (
            <div className="flex items-center gap-1.5 text-emerald-500 animate-fade-in">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-semibold">Sprint created</span>
            </div>
          )}
        </div>

        <p
          className={cn(
            "text-sm font-medium leading-relaxed",
            created && "text-muted-foreground/70",
          )}
        >
          {plan.sprintName}
        </p>
        <p className="text-xs text-muted-foreground/60 mt-1">{plan.goal}</p>

        {plan.prdTitle && (
          <p className="text-[10px] text-muted-foreground/40 mt-1.5">
            From PRD:{" "}
            <span className="text-muted-foreground/60">{plan.prdTitle}</span>
          </p>
        )}
      </div>

      {/* Stats bar */}
      <div className="relative mx-4 mb-3 flex items-center gap-4 rounded-xl border border-border/30 bg-background/40 px-3.5 py-2">
        <div className="flex items-center gap-1.5">
          <Hash className="h-3 w-3 text-muted-foreground/40" />
          <span className="text-[11px] text-muted-foreground/70">
            {plan.totalTasks} tasks
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="h-3 w-3 text-muted-foreground/40" />
          <span className="text-[11px] text-muted-foreground/70">
            {plan.totalEstimatedHours}h estimated
          </span>
        </div>
        {priorityBreakdown && (
          <span className="text-[10px] text-muted-foreground/50">
            {priorityBreakdown}
          </span>
        )}
      </div>

      {/* Milestones */}
      <div className="relative px-4 pb-3 space-y-2">
        {plan.milestones.map((milestone, i) => (
          <MilestoneSection
            key={i}
            milestone={milestone}
            defaultOpen={i === 0}
          />
        ))}
      </div>

      {/* Success state */}
      {created && createdSprintId && (
        <div className="relative border-t border-border/30 px-4 py-3 bg-white/[0.01]">
          <a
            href={`/sprints/${createdSprintId}`}
            className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Sprint created! View Sprint
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}

      {/* Action buttons */}
      {!created && (
        <div className="relative border-t border-border/30 px-4 py-3 flex items-center gap-2 bg-white/[0.01]">
          {onAdjust && (
            <Button
              size="sm"
              variant="outline"
              onClick={onAdjust}
              disabled={creating}
              className="h-8 px-4 text-xs font-medium rounded-xl border-primary/30 text-primary hover:bg-primary/10"
            >
              Adjust Plan
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={creating}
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
          <div className="flex-1" />
        </div>
      )}
    </div>
  );
}
