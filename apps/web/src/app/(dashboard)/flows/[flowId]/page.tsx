"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Clock,
  Play,
  CheckCircle2,
  Calendar,
  Webhook,
  Hand,
  Sparkles,
  GitBranch,
  Zap,
  Trash2,
  Settings2,
  Activity,
  XCircle,
  Power,
  Shield,
  FileText,
} from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import {
  useGetFlows,
  useGetFlowRuns,
  useApproveFlow,
  useRejectFlow,
  useTriggerFlow,
  useUpdateFlow,
  useDeleteFlow,
} from "@/api/flow";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  Flow,
  FlowStep,
  StepType,
  TriggerType,
  EventType,
  FlowRun,
  RunStatus,
  StepResult,
} from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const STEP_STYLES: Record<
  StepType,
  { border: string; text: string; bg: string; icon: typeof Zap; label: string }
> = {
  action: {
    border: "border-t-blue-500",
    text: "text-blue-400",
    bg: "bg-blue-500/10",
    icon: Zap,
    label: "Action",
  },
  condition: {
    border: "border-t-amber-500",
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    icon: GitBranch,
    label: "Condition",
  },
  ai_step: {
    border: "border-t-purple-500",
    text: "text-purple-400",
    bg: "bg-purple-500/10",
    icon: Sparkles,
    label: "AI Step",
  },
};

const TRIGGER_ICONS: Record<TriggerType, typeof Webhook> = {
  event: Webhook,
  schedule: Calendar,
  manual: Hand,
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  event: "Event",
  schedule: "Scheduled",
  manual: "Manual",
};

const EVENT_LABELS: Record<EventType, string> = {
  pr_opened: "PR Opened",
  pr_updated: "PR Updated",
  pr_merged: "PR Merged",
  push: "Push",
  issue_opened: "Issue Opened",
};

const RUN_STATUS_STYLES: Record<
  RunStatus,
  { text: string; bg: string; dot: string }
> = {
  running: { text: "text-blue-400", bg: "bg-blue-500/10", dot: "bg-blue-400" },
  pending_approval: {
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    dot: "bg-amber-400",
  },
  approved: {
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    dot: "bg-emerald-400",
  },
  rejected: { text: "text-red-400", bg: "bg-red-500/10", dot: "bg-red-400" },
  failed: { text: "text-red-400", bg: "bg-red-500/10", dot: "bg-red-400" },
  completed: {
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    dot: "bg-emerald-400",
  },
};

const STEP_RESULT_STATUS_STYLES: Record<
  string,
  { text: string; icon: typeof CheckCircle2 }
> = {
  success: { text: "text-emerald-400", icon: CheckCircle2 },
  failed: { text: "text-red-400", icon: XCircle },
  skipped: { text: "text-zinc-500", icon: XCircle },
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "--";
  if (ms < 1000) return `${ms}ms`;
  const secs = ms / 1000;
  if (secs < 60) return `${secs.toFixed(1)}s`;
  const mins = Math.floor(secs / 60);
  const remainSecs = Math.round(secs % 60);
  return `${mins}m ${remainSecs}s`;
}

function getTriggerContextLabel(run: FlowRun): string {
  if (run.trigger_context.type === "event" && run.trigger_context.pr_number) {
    return `PR #${run.trigger_context.pr_number}: ${run.trigger_context.pr_title ?? ""}`;
  }
  if (run.trigger_context.type === "schedule") return "Scheduled";
  if (run.trigger_context.type === "manual") {
    return run.trigger_context.triggered_by
      ? `Manual (${run.trigger_context.triggered_by})`
      : "Manual";
  }
  return "Unknown";
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function FlowDetailSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2 text-sm">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-9 w-24 rounded-lg" />
      </div>
      <Skeleton className="h-24 w-full rounded-xl" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    </div>
  );
}

// ─── Not Found ───────────────────────────────────────────────────────────────

function FlowNotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full animate-fade-in">
      <div className="text-center space-y-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/20 mx-auto">
          <XCircle className="h-5 w-5 text-muted-foreground/30" />
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Flow not found
          </p>
          <p className="text-xs text-muted-foreground/60 mt-0.5">
            This flow may have been deleted or doesn&apos;t exist.
          </p>
        </div>
        <Link
          href="/flows"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
        >
          <ArrowLeft className="h-3 w-3" />
          Back to Flows
        </Link>
      </div>
    </div>
  );
}

// ─── Visual Pipeline ─────────────────────────────────────────────────────────

function PipelineNode({
  step,
  isSelected,
  onClick,
}: {
  step: FlowStep;
  isSelected: boolean;
  onClick: () => void;
}) {
  const style = STEP_STYLES[step.type];
  const Icon = style.icon;

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex items-center gap-2.5 rounded-lg border border-border/30 bg-card/60 px-3.5 py-2.5 min-w-[130px] max-w-[160px] transition-all duration-150 border-t-2 text-left",
        style.border,
        isSelected
          ? "bg-card ring-1 ring-border/50"
          : "hover:bg-card/80 hover:border-border/40",
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", style.text)} />
      <div className="min-w-0">
        <span className="text-xs font-medium text-foreground/90 leading-tight block truncate">
          {step.label}
        </span>
        <span className="text-[10px] text-muted-foreground/50 capitalize leading-tight">
          {style.label}
        </span>
      </div>
    </button>
  );
}

function PipelineConnector() {
  return (
    <div className="flex items-center shrink-0 mx-1">
      <div className="h-px w-6 bg-border/30" />
      <svg
        width="6"
        height="10"
        viewBox="0 0 6 10"
        className="text-border/40 -ml-px shrink-0"
      >
        <path
          d="M1 1 L4.5 5 L1 9"
          stroke="currentColor"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function FlowPipeline({
  steps,
  selectedStepId,
  onSelectStep,
}: {
  steps: FlowStep[];
  selectedStepId: string;
  onSelectStep: (id: string) => void;
}) {
  const sorted = [...steps].sort((a, b) => a.order - b.order);

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      <div className="flex items-center gap-1.5 px-4 pt-3 pb-2">
        <Activity className="h-3 w-3 text-muted-foreground/40" />
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
          Pipeline
        </span>
        <span className="text-[10px] text-muted-foreground/30">
          {steps.length} steps
        </span>
      </div>
      <div className="flex items-center overflow-x-auto px-4 pb-4 pt-1 scrollbar-none">
        {sorted.map((step, i) => (
          <div key={step.id} className="flex items-center shrink-0">
            <PipelineNode
              step={step}
              isSelected={step.id === selectedStepId}
              onClick={() => onSelectStep(step.id)}
            />
            {i < sorted.length - 1 && <PipelineConnector />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Step Config Panel ───────────────────────────────────────────────────────

function StepConfigPanel({ step }: { step: FlowStep }) {
  const style = STEP_STYLES[step.type];
  const Icon = style.icon;

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border/15">
        <Icon className={cn("h-4 w-4", style.text)} />
        <div>
          <h3 className="text-sm font-medium">{step.label}</h3>
          <p className="text-[10px] text-muted-foreground/50 capitalize">
            {style.label} step
          </p>
        </div>
      </div>

      <div className="px-4 py-3 space-y-3">
        {step.type === "action" && step.action && (
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
              Configuration
            </h4>
            <div className="rounded-md border border-border/15 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border/10">
                <span className="text-[11px] text-muted-foreground/50">
                  Action Type
                </span>
                <span className="text-[11px] font-mono text-foreground/70">
                  {step.action}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[11px] text-muted-foreground/50">
                  Label
                </span>
                <span className="text-[11px] font-mono text-foreground/70">
                  {step.label}
                </span>
              </div>
            </div>
          </div>
        )}

        {step.type === "condition" && step.condition && (
          <div className="space-y-1.5">
            <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
              Condition
            </h4>
            <div className="rounded-md border border-border/15 overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border/10">
                <span className="text-[11px] text-muted-foreground/50">
                  Field
                </span>
                <span className="text-[11px] font-mono text-foreground/70">
                  {step.condition.field}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 border-b border-border/10">
                <span className="text-[11px] text-muted-foreground/50">
                  Operator
                </span>
                <span className="text-[11px] font-mono text-foreground/70">
                  {step.condition.operator}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[11px] text-muted-foreground/50">
                  Value
                </span>
                <span className="text-[11px] font-mono text-foreground/70">
                  {step.condition.value}
                </span>
              </div>
            </div>
          </div>
        )}

        {step.type === "ai_step" && step.ai_config && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
                AI Configuration
              </h4>
              <div className="rounded-md border border-border/15 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 border-b border-border/10">
                  <span className="text-[11px] text-muted-foreground/50">
                    Persona
                  </span>
                  <span className="text-[11px] font-mono text-foreground/70">
                    {step.ai_config.persona}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-[11px] text-muted-foreground/50">
                    Output Format
                  </span>
                  <span className="text-[11px] font-mono text-foreground/70">
                    {step.ai_config.output_format}
                  </span>
                </div>
              </div>
            </div>

            {step.ai_config.default_instructions && (
              <div className="space-y-1">
                <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
                  Default Instructions
                </h4>
                <p className="text-[11px] text-muted-foreground/60 leading-relaxed bg-muted/5 rounded-md px-3 py-2 border border-border/10">
                  {step.ai_config.default_instructions}
                </p>
              </div>
            )}

            {step.ai_config.custom_instructions && (
              <div className="space-y-1">
                <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
                  Custom Instructions
                </h4>
                <p className="text-[11px] text-muted-foreground/60 leading-relaxed bg-muted/5 rounded-md px-3 py-2 border border-border/10">
                  {step.ai_config.custom_instructions}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="pt-1">
          <div className="flex items-center justify-between px-3 py-2 rounded-md bg-muted/5 border border-border/10">
            <span className="text-[10px] text-muted-foreground/40">
              Step ID
            </span>
            <span className="text-[10px] font-mono text-muted-foreground/50">
              {step.id}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Step Result Row (expandable) ────────────────────────────────────────────

function StepResultRow({
  result,
  step,
}: {
  result: StepResult;
  step: FlowStep | undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  const statusStyle = STEP_RESULT_STATUS_STYLES[result.status] ?? {
    text: "text-zinc-500",
    icon: XCircle,
  };
  const StatusIcon = statusStyle.icon;

  return (
    <div className="border-b border-border/8 last:border-0">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 w-full px-3 py-2 text-left hover:bg-muted/5 transition-colors"
      >
        <StatusIcon className={cn("h-3 w-3 shrink-0", statusStyle.text)} />
        <span className="text-[11px] text-foreground/80 flex-1 truncate">
          {step?.label ?? result.step_id}
        </span>
        <span className="text-[10px] font-mono text-muted-foreground/50">
          {formatDuration(result.duration_ms)}
        </span>
        <ChevronDown
          className={cn(
            "h-3 w-3 text-muted-foreground/30 transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>
      {expanded && result.output != null && (
        <div className="px-3 pb-2.5">
          <pre className="text-[10px] font-mono text-muted-foreground/50 leading-relaxed bg-muted/5 rounded-md px-3 py-2 border border-border/10 overflow-x-auto max-h-40 scrollbar-none">
            {typeof result.output === "string"
              ? result.output
              : JSON.stringify(result.output, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// ─── Run History Table ───────────────────────────────────────────────────────

function RunHistoryTable({ runs, flow }: { runs: FlowRun[]; flow: Flow }) {
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
  const approveFlow = useApproveFlow();
  const rejectFlow = useRejectFlow();
  const stepMap = new Map(flow.steps.map((s) => [s.id, s]));

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-border/15">
        <Clock className="h-3 w-3 text-muted-foreground/40" />
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
          Run History
        </span>
        {runs.length > 0 && (
          <span className="text-[10px] text-muted-foreground/30">
            {runs.length} runs
          </span>
        )}
      </div>

      {runs.length === 0 ? (
        <div className="flex flex-col items-center py-8 gap-2">
          <Clock className="h-4 w-4 text-muted-foreground/20" />
          <p className="text-xs text-muted-foreground/35">No runs yet.</p>
        </div>
      ) : (
        <div>
          <div className="grid grid-cols-5 gap-2 px-4 py-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35 border-b border-border/10">
            <span>Run ID</span>
            <span>Status</span>
            <span>Duration</span>
            <span>Trigger</span>
            <span className="text-right">When</span>
          </div>
          {runs.map((run) => {
            const statusStyle = RUN_STATUS_STYLES[run.status];
            const isExpanded = expandedRunId === run.id;

            return (
              <div key={run.id}>
                <button
                  onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                  className={cn(
                    "grid grid-cols-5 gap-2 px-4 py-2.5 text-xs items-center w-full text-left transition-colors hover:bg-muted/5",
                    isExpanded && "bg-muted/5",
                  )}
                >
                  <span className="font-mono text-[11px] text-muted-foreground/50 truncate">
                    {run.id.slice(-7)}
                  </span>
                  <span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-[10px] font-medium rounded-full px-1.5 py-0.5",
                        statusStyle.text,
                        statusStyle.bg,
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          statusStyle.dot,
                        )}
                      />
                      {run.status.replace("_", " ")}
                    </span>
                  </span>
                  <span className="font-mono text-muted-foreground/60 text-[11px]">
                    {formatDuration(run.duration_ms)}
                  </span>
                  <span className="text-[11px] text-muted-foreground/55 truncate">
                    {getTriggerContextLabel(run)}
                  </span>
                  <span className="text-muted-foreground/45 text-right text-[11px]">
                    {formatRelativeTime(run.started_at)}
                  </span>
                </button>

                {/* Expanded run details */}
                {isExpanded && (
                  <div className="px-4 pb-3">
                    <div className="rounded-md border border-border/15 bg-card/20 overflow-hidden">
                      {/* Per-step results */}
                      {run.step_results.length > 0 && (
                        <div>
                          <div className="px-3 py-1.5 border-b border-border/10">
                            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
                              Step Results
                            </span>
                          </div>
                          {run.step_results.map((result) => (
                            <StepResultRow
                              key={result.step_id}
                              result={result}
                              step={stepMap.get(result.step_id)}
                            />
                          ))}
                        </div>
                      )}

                      {/* Approval section for pending_approval runs */}
                      {run.status === "pending_approval" && run.approval && (
                        <div className="border-t border-border/15">
                          <div className="px-3 py-2.5 space-y-2.5">
                            <div className="flex items-center gap-1.5">
                              <Shield className="h-3 w-3 text-amber-400" />
                              <span className="text-[10px] font-medium uppercase tracking-wider text-amber-400/80">
                                Pending Approval
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground/60 leading-relaxed">
                              {run.approval.summary}
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  approveFlow.mutate(run.id);
                                }}
                                disabled={approveFlow.isPending}
                                className="flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Approve
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  rejectFlow.mutate({ runId: run.id });
                                }}
                                disabled={rejectFlow.isPending}
                                className="flex items-center gap-1 rounded-md bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-400 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Flow Settings Section ───────────────────────────────────────────────────

function FlowSettings({ flow }: { flow: Flow }) {
  const TriggerIcon = TRIGGER_ICONS[flow.trigger.type];

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-border/15">
        <Settings2 className="h-3 w-3 text-muted-foreground/40" />
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
          Flow Settings
        </span>
      </div>

      <div className="divide-y divide-border/10">
        <div className="px-4 py-3">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
            Name
          </label>
          <p className="text-sm font-medium mt-1">{flow.name}</p>
        </div>
        <div className="px-4 py-3">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
            Description
          </label>
          <p className="text-xs text-muted-foreground/60 mt-1 leading-relaxed">
            {flow.description}
          </p>
        </div>
        <div className="px-4 py-3">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
            Trigger
          </label>
          <div className="flex items-center gap-2 mt-1.5">
            <TriggerIcon className="h-3.5 w-3.5 text-muted-foreground/50" />
            <span className="text-xs font-medium">
              {TRIGGER_LABELS[flow.trigger.type]}
            </span>
            {flow.trigger.event && (
              <span className="text-[11px] text-muted-foreground/50">
                -- {EVENT_LABELS[flow.trigger.event]}
              </span>
            )}
          </div>
          {flow.trigger.repo && (
            <p className="text-[11px] text-muted-foreground/45 mt-1 font-mono">
              {flow.trigger.repo}
              {flow.trigger.branches && flow.trigger.branches.length > 0 && (
                <span> ({flow.trigger.branches.join(", ")})</span>
              )}
            </p>
          )}
          {flow.trigger.cron && (
            <p className="text-[11px] text-muted-foreground/45 mt-1 font-mono">
              cron: {flow.trigger.cron}
            </p>
          )}
        </div>
        <div className="px-4 py-3">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
            Approval Gate
          </label>
          <div className="flex items-center gap-2 mt-1.5">
            <Shield className="h-3.5 w-3.5 text-muted-foreground/50" />
            <span className="text-xs font-medium">
              {flow.approval_gate_enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
        </div>
        <div className="px-4 py-3">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
            Template
          </label>
          <div className="flex items-center gap-2 mt-1.5">
            <FileText className="h-3.5 w-3.5 text-muted-foreground/50" />
            <span className="text-[11px] font-mono text-muted-foreground/55">
              {flow.template_id}
            </span>
          </div>
        </div>
        <div className="px-4 py-3 flex gap-8">
          <div>
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
              Created
            </label>
            <p className="text-xs text-muted-foreground/55 mt-1 font-mono">
              {formatDate(flow.created_at)}
            </p>
          </div>
          <div>
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/35">
              Updated
            </label>
            <p className="text-xs text-muted-foreground/55 mt-1 font-mono">
              {formatDate(flow.updated_at)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function FlowDetailPage({
  params,
}: {
  params: Promise<{ flowId: string }>;
}) {
  const { flowId } = use(params);
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const { flows, flowsLoading: loading } = useGetFlows(projectId);
  const { runs, runsLoading } = useGetFlowRuns(flowId);
  const triggerFlow = useTriggerFlow(projectId);
  const updateFlow = useUpdateFlow(projectId);
  const deleteFlow = useDeleteFlow(projectId);

  const flow = flows.find((f) => f.id === flowId) ?? null;
  const [selectedStepId, setSelectedStepId] = useState<string>("");

  const sortedSteps = flow
    ? [...flow.steps].sort((a, b) => a.order - b.order)
    : [];
  const firstStepId = sortedSteps[0]?.id ?? "";
  const activeStepId = selectedStepId || firstStepId;
  const selectedStep = flow?.steps.find((s) => s.id === activeStepId) ?? null;

  if (!currentWorkspace) {
    return (
      <div className="flex items-center justify-center h-full animate-fade-in">
        <p className="text-sm text-muted-foreground">Select a workspace</p>
      </div>
    );
  }

  if (loading) {
    return <FlowDetailSkeleton />;
  }

  if (!flow) {
    return <FlowNotFound />;
  }

  const isActive = flow.status === "active";
  const TriggerIcon = TRIGGER_ICONS[flow.trigger.type];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-5 animate-fade-in">
        {/* ── Breadcrumb ────────────────────────────────────────────────── */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link
            href="/flows"
            className="hover:text-foreground transition-colors"
          >
            Flows
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground font-medium truncate max-w-[200px]">
            {flow.name}
          </span>
        </div>

        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold text-foreground truncate">
                {flow.name}
              </h1>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium",
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : flow.status === "draft"
                      ? "bg-amber-500/10 text-amber-400"
                      : "bg-zinc-500/10 text-zinc-400",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    isActive
                      ? "bg-emerald-400"
                      : flow.status === "draft"
                        ? "bg-amber-400"
                        : "bg-zinc-400",
                  )}
                />
                {flow.status}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground/60">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>Last run {formatRelativeTime(flow.last_run_at)}</span>
              </div>
              <span className="text-border/40">|</span>
              <div className="flex items-center gap-1">
                <Play className="h-3 w-3" />
                <span>{flow.total_runs} runs</span>
              </div>
              <span className="text-border/40">|</span>
              <div className="flex items-center gap-1">
                <TriggerIcon className="h-3 w-3" />
                <span>
                  {TRIGGER_LABELS[flow.trigger.type]}
                  {flow.trigger.event &&
                    ` -- ${EVENT_LABELS[flow.trigger.event]}`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Action Bar ────────────────────────────────────────────────── */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => triggerFlow.mutate({ flowId: flow.id })}
            disabled={triggerFlow.isPending}
            className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Play className="h-3 w-3" />
            {triggerFlow.isPending ? "Running..." : "Run Now"}
          </button>
          <button
            onClick={() =>
              updateFlow.mutate({
                id: flow.id,
                updates: {
                  status: isActive ? "disabled" : "active",
                },
              })
            }
            disabled={updateFlow.isPending}
            className="flex items-center gap-1.5 rounded-md border border-border/30 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/10 hover:text-foreground disabled:opacity-50"
          >
            <Power className="h-3 w-3" />
            {isActive ? "Disable" : "Enable"}
          </button>
          <button
            onClick={() =>
              deleteFlow.mutate(flow.id, {
                onSuccess: () => router.push("/flows"),
              })
            }
            disabled={deleteFlow.isPending}
            className="flex items-center gap-1.5 rounded-md border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400/60 transition-colors hover:bg-red-500/5 hover:text-red-400 ml-auto disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            {deleteFlow.isPending ? "Deleting..." : "Delete"}
          </button>
        </div>

        {/* ── Visual Pipeline ───────────────────────────────────────────── */}
        <FlowPipeline
          steps={flow.steps}
          selectedStepId={activeStepId}
          onSelectStep={setSelectedStepId}
        />

        {/* ── Step Config + Run History ──────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {selectedStep && <StepConfigPanel step={selectedStep} />}
          {runsLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : (
            <RunHistoryTable runs={runs} flow={flow} />
          )}
        </div>

        {/* ── Flow Settings ─────────────────────────────────────────────── */}
        <FlowSettings flow={flow} />

        {/* ── Back Link ─────────────────────────────────────────────────── */}
        <div className="pt-2 pb-4">
          <Link
            href="/flows"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            Back to Flows
          </Link>
        </div>
      </div>
    </div>
  );
}
