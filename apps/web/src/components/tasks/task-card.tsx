"use client";

import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Task, PRIORITY_COLORS } from "@/types/task";
import { cn } from "@/lib/utils";
import { Clock, Tag, Bot, DollarSign, Eye, RotateCcw } from "lucide-react";
import { ModelBadge } from "@/components/model-selector";

/** Dot color keyed by priority. */
const PRIORITY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-blue-500",
  low: "bg-slate-500",
};

/** Return a human-friendly relative time string. */
function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  agentName?: string;
  projectName?: string;
  progress?: number;
}

export function TaskCard({
  task,
  onClick,
  agentName,
  projectName,
  progress,
}: TaskCardProps) {
  const shortId = task.id.slice(0, 6).toUpperCase();

  const criteriaProgress = useMemo(() => {
    if (!task.criteria || task.criteria.length === 0) return null;
    const total = task.criteria.length;
    const completed = task.status === "done" ? total : 0;
    return {
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [task.criteria, task.status]);

  // Use agent run progress if available, otherwise criteria progress
  const displayProgress =
    progress != null
      ? progress
      : (criteriaProgress?.pct ??
        (task.status === "done" ? 100 : task.status === "running" ? 45 : 0));

  return (
    <Card
      className={cn(
        "cursor-pointer border-border bg-card transition-all duration-200",
        "hover:-translate-y-[1px] hover:shadow-md",
        "active:scale-[0.98]",
        "animate-fade-in group/card",
      )}
      onClick={() => onClick(task)}
    >
      <CardContent className="p-3 space-y-2">
        {/* Header: priority dot + title + badge */}
        <div className="flex items-start gap-2">
          <span
            className={cn(
              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
              PRIORITY_DOT[task.priority] ?? "bg-slate-500",
            )}
            title={task.priority}
          />
          <h4 className="flex-1 text-xs font-medium leading-snug line-clamp-2">
            {task.title}
          </h4>
          <Badge
            className={cn(
              "shrink-0 text-[10px] px-1.5 py-0 rounded-full",
              PRIORITY_COLORS[task.priority],
            )}
            variant="outline"
          >
            {task.priority}
          </Badge>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Progress</span>
            <span>{displayProgress}%</span>
          </div>
          <Progress value={displayProgress} className="h-1" />
        </div>

        {/* Model + Agent + cost row */}
        <div className="flex items-center gap-2 flex-wrap">
          <ModelBadge modelId={task.model} />
          {agentName && (
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 rounded-full border-violet-500/30 bg-violet-500/10 text-violet-300"
            >
              <Bot className="h-2.5 w-2.5 mr-0.5" />
              {agentName}
            </Badge>
          )}
          {task.cost_usd != null && task.cost_usd > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-emerald-400 font-mono">
              <DollarSign className="h-2.5 w-2.5" />
              {task.cost_usd.toFixed(2)}
            </span>
          )}
          {projectName && (
            <span className="hidden md:inline text-[9px] text-muted-foreground/60 truncate">
              {projectName}
            </span>
          )}
        </div>

        {/* Tags - hidden on mobile */}
        {task.tags.length > 0 && (
          <div className="hidden md:flex items-center gap-1 flex-wrap">
            {task.tags.slice(0, 3).map((tag) => (
              <Badge
                key={tag}
                variant="secondary"
                className="text-[9px] px-2 py-0 rounded-full bg-muted text-muted-foreground"
              >
                <Tag className="h-2.5 w-2.5 mr-0.5" />
                {tag}
              </Badge>
            ))}
            {task.tags.length > 3 && (
              <span className="text-[9px] text-muted-foreground/50">
                +{task.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer: task ID + time + hover actions - hidden on mobile */}
        <div className="hidden md:flex items-center justify-between pt-1 border-t border-border/50">
          <span className="text-[10px] font-mono text-muted-foreground/60">
            #{shortId}
          </span>
          <div className="flex items-center gap-1">
            {/* Quick action buttons on hover */}
            <div className="hidden group-hover/card:flex items-center gap-0.5 mr-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClick(task);
                }}
                className="rounded p-0.5 text-muted-foreground/50 hover:text-foreground hover:bg-muted transition-colors"
                title="View details"
              >
                <Eye className="h-3 w-3" />
              </button>
              {task.status === "failed" && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    // Retry action - opens detail sheet
                    onClick(task);
                  }}
                  className="rounded p-0.5 text-muted-foreground/50 hover:text-orange-400 hover:bg-orange-500/10 transition-colors"
                  title="Retry task"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
            {task.created_at && (
              <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground/60">
                <Clock className="h-2.5 w-2.5" />
                {relativeTime(task.created_at)}
              </span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
