"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Circle,
  PauseCircle,
  MinusCircle,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetFlowRunSteps, useApproveFlow, useRejectFlow } from "@/api/flow";
import type { FlowRunStepRecord } from "@/api/flow";
import type { RunStatus } from "@/types/flow";

// ─── Status Config ──────────────────────────────────────────────────────────

const STEP_STATUS_CONFIG = {
  completed: {
    icon: CheckCircle2,
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    label: "Completed",
  },
  running: {
    icon: Loader2,
    text: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    label: "Running",
  },
  failed: {
    icon: XCircle,
    text: "text-red-400",
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    label: "Failed",
  },
  pending: {
    icon: Circle,
    text: "text-zinc-500",
    bg: "bg-zinc-500/5",
    border: "border-zinc-500/10",
    label: "Pending",
  },
  skipped: {
    icon: MinusCircle,
    text: "text-zinc-400",
    bg: "bg-zinc-500/10",
    border: "border-zinc-500/15",
    label: "Skipped",
  },
} as const;

const RUN_STATUS_CONFIG: Record<
  RunStatus,
  { text: string; bg: string; label: string }
> = {
  running: { text: "text-blue-400", bg: "bg-blue-500/10", label: "Running" },
  pending_approval: {
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    label: "Awaiting Approval",
  },
  approved: {
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    label: "Approved",
  },
  rejected: { text: "text-red-400", bg: "bg-red-500/10", label: "Rejected" },
  failed: { text: "text-red-400", bg: "bg-red-500/10", label: "Failed" },
  completed: {
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    label: "Completed",
  },
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatDuration(
  startedAt: string | null,
  completedAt: string | null,
): string {
  if (!startedAt) return "-";
  const start = new Date(startedAt).getTime();
  const end = completedAt ? new Date(completedAt).getTime() : Date.now();
  const ms = end - start;
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.floor((ms % 60_000) / 1000);
  return `${mins}m ${secs}s`;
}

function formatOutput(output: unknown): string {
  if (output === null || output === undefined) return "No output";
  if (typeof output === "string") return output;
  return JSON.stringify(output, null, 2);
}

// ─── Step Row ───────────────────────────────────────────────────────────────

function StepRow({
  step,
  isApprovalGate,
  approvalId,
}: {
  step: FlowRunStepRecord;
  isApprovalGate: boolean;
  approvalId?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const approveFlow = useApproveFlow();
  const rejectFlow = useRejectFlow();

  const config = STEP_STATUS_CONFIG[step.status] ?? STEP_STATUS_CONFIG.pending;
  const StatusIcon = config.icon;
  const isRunning = step.status === "running";

  const hasDetails = step.output !== null || step.error !== null;
  const showApprovalButtons =
    isApprovalGate && step.status === "completed" && approvalId;

  return (
    <div className={cn("rounded-lg border overflow-hidden", config.border)}>
      <button
        onClick={() => hasDetails && setExpanded(!expanded)}
        className={cn(
          "flex items-center gap-3 w-full px-4 py-3 text-left transition-colors",
          hasDetails && "hover:bg-muted/5 cursor-pointer",
        )}
      >
        {/* Status icon */}
        <StatusIcon
          className={cn(
            "h-4 w-4 shrink-0",
            config.text,
            isRunning && "animate-spin",
          )}
        />

        {/* Step info */}
        <div className="min-w-0 flex-1">
          <span className="text-xs font-medium text-foreground/90 block truncate">
            {step.nodeName ?? step.nodeType ?? "Step"}
          </span>
          <span className="text-[10px] text-muted-foreground/50 capitalize">
            {step.nodeType}
          </span>
        </div>

        {/* Status badge */}
        <div
          className={cn(
            "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium shrink-0",
            config.bg,
            config.text,
          )}
        >
          {config.label}
        </div>

        {/* Duration */}
        <span className="text-[11px] font-mono text-muted-foreground/45 shrink-0 w-14 text-right">
          {formatDuration(step.startedAt, step.completedAt)}
        </span>

        {/* Expand toggle */}
        {hasDetails && (
          <div className="shrink-0 text-muted-foreground/30">
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </div>
        )}
      </button>

      {/* Expandable details */}
      {expanded && hasDetails && (
        <div className="border-t border-border/10 px-4 py-3 bg-muted/[0.03] space-y-2">
          {step.error && (
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-red-400/60">
                Error
              </span>
              <p className="text-[11px] text-red-400/80 mt-0.5">{step.error}</p>
            </div>
          )}
          {step.output !== null && step.output !== undefined && (
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
                Output
              </span>
              <pre className="text-[11px] font-mono text-muted-foreground/60 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-48 overflow-y-auto scrollbar-none mt-0.5">
                {formatOutput(step.output)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Approval buttons */}
      {showApprovalButtons && (
        <div className="border-t border-amber-500/10 px-4 py-3 bg-amber-500/[0.02] flex items-center gap-2">
          <PauseCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span className="text-xs text-amber-400/80 flex-1">
            Approval required to continue
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              approveFlow.mutate(approvalId);
            }}
            disabled={approveFlow.isPending}
            className="flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400 border border-emerald-500/25 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <Check className="h-3 w-3" />
            Approve
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              rejectFlow.mutate({ runId: approvalId });
            }}
            disabled={rejectFlow.isPending}
            className="flex items-center gap-1.5 rounded-md bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 border border-red-500/20 transition-colors hover:bg-red-500/20 disabled:opacity-50"
          >
            <X className="h-3 w-3" />
            Reject
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Flow Run Monitor ───────────────────────────────────────────────────────

interface FlowRunMonitorProps {
  flowRunId: string;
  runStatus: RunStatus;
  approvalId?: string;
}

export function FlowRunMonitor({
  flowRunId,
  runStatus,
  approvalId,
}: FlowRunMonitorProps) {
  const { steps, stepsLoading } = useGetFlowRunSteps(flowRunId);

  const runStatusConfig =
    RUN_STATUS_CONFIG[runStatus] ?? RUN_STATUS_CONFIG.running;

  if (stepsLoading) {
    return (
      <div className="rounded-lg border border-border/20 bg-card/30 p-6 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground/40" />
        <span className="text-xs text-muted-foreground/50">
          Loading steps...
        </span>
      </div>
    );
  }

  const sortedSteps = [...steps].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const completedCount = sortedSteps.filter(
    (s) => s.status === "completed",
  ).length;
  const totalCount = sortedSteps.length;

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-1.5">
          <Activity className="h-3 w-3 text-muted-foreground/40" />
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
            Run Steps
          </span>
          <span className="text-[10px] text-muted-foreground/30">
            {completedCount}/{totalCount}
          </span>
        </div>
        <div
          className={cn(
            "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
            runStatusConfig.bg,
            runStatusConfig.text,
          )}
        >
          {runStatusConfig.label}
        </div>
      </div>

      {/* Steps list */}
      <div className="px-4 pb-4 space-y-2">
        {sortedSteps.length === 0 ? (
          <p className="text-xs text-muted-foreground/40 text-center py-4">
            No steps recorded yet
          </p>
        ) : (
          sortedSteps.map((step) => (
            <StepRow
              key={step.id}
              step={step}
              isApprovalGate={step.nodeType === "approval_gate"}
              approvalId={
                step.nodeType === "approval_gate" &&
                runStatus === "pending_approval"
                  ? approvalId
                  : undefined
              }
            />
          ))
        )}
      </div>
    </div>
  );
}
