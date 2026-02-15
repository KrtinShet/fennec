"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  DollarSign,
  GitBranch,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type WorkerStatus = "queued" | "running" | "completed" | "failed" | "blocked";

interface WorkerTask {
  id: string;
  title: string;
  status: WorkerStatus;
  agentModel?: string;
  elapsedMs?: number;
  costUsd?: number;
  blockedBy?: string[];
}

interface ParallelProgressProps {
  tasks: WorkerTask[];
  className?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}

function StatusIcon({ status }: { status: WorkerStatus }) {
  switch (status) {
    case "running":
      return <Loader2 className="h-3 w-3 animate-spin text-[#FF6B2B]" />;
    case "completed":
      return <CheckCircle2 className="h-3 w-3 text-emerald-400" />;
    case "failed":
      return <XCircle className="h-3 w-3 text-red-400" />;
    case "blocked":
      return <GitBranch className="h-3 w-3 text-yellow-400/60" />;
    case "queued":
    default:
      return <Clock className="h-3 w-3 text-muted-foreground/40" />;
  }
}

function statusLabel(status: WorkerStatus): string {
  switch (status) {
    case "running":
      return "Running";
    case "completed":
      return "Done";
    case "failed":
      return "Failed";
    case "blocked":
      return "Blocked";
    case "queued":
      return "Queued";
  }
}

// ─── Worker Row ───────────────────────────────────────────────────────────────

function WorkerRow({ task }: { task: WorkerTask }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 transition-colors",
        task.status === "running" &&
          "bg-[#FF6B2B]/5 border border-[#FF6B2B]/10",
        task.status === "completed" && "opacity-60",
        task.status === "failed" && "bg-red-500/5 border border-red-500/10",
        task.status === "blocked" && "opacity-40",
        task.status === "queued" && "opacity-50",
      )}
    >
      <StatusIcon status={task.status} />

      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-foreground/80 truncate">
          {task.title}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground/40">
          <span>{statusLabel(task.status)}</span>
          {task.agentModel && (
            <span className="flex items-center gap-0.5">
              <Cpu className="h-2 w-2" />
              {task.agentModel}
            </span>
          )}
          {task.elapsedMs != null && task.status === "running" && (
            <span>{formatElapsed(task.elapsedMs)}</span>
          )}
          {task.costUsd != null && task.status === "completed" && (
            <span className="flex items-center gap-0.5">
              <DollarSign className="h-2 w-2" />${task.costUsd.toFixed(3)}
            </span>
          )}
          {task.blockedBy && task.blockedBy.length > 0 && (
            <span className="text-yellow-400/50">
              waiting on {task.blockedBy.length} task
              {task.blockedBy.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ParallelProgress({ tasks, className }: ParallelProgressProps) {
  const completed = tasks.filter((t) => t.status === "completed").length;
  const failed = tasks.filter((t) => t.status === "failed").length;
  const running = tasks.filter((t) => t.status === "running").length;
  const total = tasks.length;
  const progress = total > 0 ? ((completed + failed) / total) * 100 : 0;
  const totalCost = tasks.reduce((sum, t) => sum + (t.costUsd ?? 0), 0);

  // Sort: running first, then queued/blocked, then completed/failed
  const sortOrder: Record<WorkerStatus, number> = {
    running: 0,
    queued: 1,
    blocked: 2,
    completed: 3,
    failed: 3,
  };
  const sorted = [...tasks].sort(
    (a, b) => sortOrder[a.status] - sortOrder[b.status],
  );

  return (
    <div className={cn("space-y-3", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-medium text-foreground/70">
            Worker Execution
          </h3>
          <Badge
            variant="outline"
            className="text-[10px] bg-zinc-800/50 border-border/20"
          >
            {running} active
          </Badge>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground/40">
          <span>
            {completed}/{total} done
          </span>
          {failed > 0 && <span className="text-red-400">{failed} failed</span>}
          {totalCost > 0 && <span>${totalCost.toFixed(3)} spent</span>}
        </div>
      </div>

      {/* Progress bar */}
      <Progress value={progress} className="h-1" />

      {/* Task list */}
      <div className="space-y-1">
        {sorted.map((task) => (
          <WorkerRow key={task.id} task={task} />
        ))}
      </div>
    </div>
  );
}
