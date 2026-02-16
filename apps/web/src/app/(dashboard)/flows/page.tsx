"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Workflow,
  Plus,
  Clock,
  Play,
  Calendar,
  Webhook,
  Hand,
  Sparkles,
  GitBranch,
  ChevronRight,
  ChevronDown,
  Zap,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MessageSquare,
} from "lucide-react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useProject } from "@/contexts/project-context";
import {
  useGetFlows,
  useGetFlowApprovals,
  useApproveFlow,
  useRejectFlow,
} from "@/api/flow";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
  Flow,
  FlowStep,
  FlowTemplate,
  FlowRun,
  TriggerType,
  StepType,
  FlowCategory,
} from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const STEP_STYLES: Record<
  StepType,
  { bg: string; border: string; text: string }
> = {
  action: {
    bg: "bg-blue-500/15",
    border: "border-blue-500/30",
    text: "text-blue-300",
  },
  condition: {
    bg: "bg-amber-500/15",
    border: "border-amber-500/30",
    text: "text-amber-300",
  },
  ai_step: {
    bg: "bg-purple-500/15",
    border: "border-purple-500/30",
    text: "text-purple-300",
  },
};

const TRIGGER_ICONS: Record<TriggerType, typeof Calendar> = {
  event: Webhook,
  schedule: Calendar,
  manual: Hand,
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  event: "Event",
  schedule: "Scheduled",
  manual: "Manual",
};

const CATEGORY_LABELS: Record<FlowCategory, string> = {
  code_review: "Code Review",
  testing: "Testing",
  deployment: "Deployment",
  project_management: "Project Mgmt",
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

function getTriggerSummary(flow: Flow): string {
  if (flow.trigger.type === "event" && flow.trigger.event) {
    const labels: Record<string, string> = {
      pr_opened: "PR Opened",
      pr_updated: "PR Updated",
      pr_merged: "PR Merged",
      push: "Push",
      issue_opened: "Issue Opened",
    };
    return labels[flow.trigger.event] ?? flow.trigger.event;
  }
  if (flow.trigger.type === "schedule" && flow.trigger.cron) {
    return `Cron: ${flow.trigger.cron}`;
  }
  return TRIGGER_LABELS[flow.trigger.type];
}

// ─── Loading Skeleton ────────────────────────────────────────────────────────

function FlowsSkeleton() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-10 w-full rounded-lg" />
              <div className="flex gap-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-20" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── Mini Pipeline Visualization ─────────────────────────────────────────────

function MiniPipeline({ steps }: { steps: FlowStep[] }) {
  return (
    <div className="flex items-center gap-0 overflow-x-auto py-2 scrollbar-none">
      {steps.map((step, i) => {
        const style = STEP_STYLES[step.type];
        return (
          <div key={step.id} className="flex items-center shrink-0">
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
                style.bg,
                style.border,
                style.text,
              )}
            >
              {step.type === "ai_step" && (
                <Sparkles className="h-3 w-3 shrink-0" />
              )}
              {step.type === "condition" && (
                <GitBranch className="h-3 w-3 shrink-0" />
              )}
              {step.type === "action" && <Zap className="h-3 w-3 shrink-0" />}
              {step.label}
            </div>
            {i < steps.length - 1 && (
              <div className="flex items-center mx-1">
                <div className="h-px w-4 bg-border" />
                <ChevronRight className="h-3 w-3 -ml-1 text-muted-foreground/40" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Flow Card ───────────────────────────────────────────────────────────────

function FlowCard({ flow }: { flow: Flow }) {
  const TriggerIcon = TRIGGER_ICONS[flow.trigger.type];
  const isActive = flow.status === "active";

  return (
    <Link href={`/flows/${flow.id}`}>
      <Card className="group hover:border-border transition-colors duration-200 cursor-pointer">
        <CardContent className="p-5 space-y-3">
          {/* Header row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                  isActive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-muted/30 text-muted-foreground/50",
                )}
              >
                <TriggerIcon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold tracking-tight truncate">
                  {flow.name}
                </h3>
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                  {flow.description}
                </p>
              </div>
            </div>

            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider shrink-0",
                isActive
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : flow.status === "disabled"
                    ? "bg-zinc-500/10 text-zinc-400 border border-zinc-500/20"
                    : "bg-amber-500/10 text-amber-400 border border-amber-500/20",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  isActive
                    ? "bg-emerald-400 shadow-[0_0_4px_theme(colors.emerald.400/0.6)]"
                    : flow.status === "disabled"
                      ? "bg-zinc-500"
                      : "bg-amber-400",
                )}
              />
              {flow.status}
            </div>
          </div>

          {/* Pipeline */}
          <MiniPipeline steps={flow.steps} />

          {/* Footer stats */}
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground pt-1">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              <span>{formatRelativeTime(flow.last_run_at)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Play className="h-3 w-3" />
              <span>{flow.total_runs} runs</span>
            </div>
            {flow.approval_gate_enabled && (
              <Badge
                variant="outline"
                className="text-[9px] px-1.5 py-0 border-amber-500/20 text-amber-400 bg-amber-500/5"
              >
                Approval Gate
              </Badge>
            )}
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-muted-foreground/50">
                {getTriggerSummary(flow)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Approval Card ───────────────────────────────────────────────────────────

function PendingApprovalCard({
  run,
  flows,
  onApprove,
  onReject,
}: {
  run: FlowRun;
  flows: Flow[];
  onApprove: (runId: string) => void;
  onReject: (runId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const flow = flows.find((f) => f.id === run.flow_id);
  if (!flow || !run.approval) return null;

  const triggerLabel = run.trigger_context.pr_number
    ? `PR #${run.trigger_context.pr_number}: ${run.trigger_context.pr_title}`
    : run.trigger_context.scheduled_at
      ? "Scheduled run"
      : "Manual run";

  return (
    <Card className="border-amber-500/20 bg-amber-500/[0.02]">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
              <h3 className="text-sm font-semibold truncate">{flow.name}</h3>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
              {triggerLabel}
            </p>
          </div>
          <Badge className="text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-400 border-amber-500/20 shrink-0">
            Pending
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground/80 leading-relaxed">
          {run.approval.summary}
        </p>

        {/* Expandable proposed actions */}
        {run.approval.proposed_actions.length > 0 && (
          <div>
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronDown
                className={cn(
                  "h-3 w-3 transition-transform",
                  expanded && "rotate-180",
                )}
              />
              {run.approval.proposed_actions.length} proposed action
              {run.approval.proposed_actions.length !== 1 ? "s" : ""}
            </button>
            {expanded && (
              <div className="mt-2 space-y-2 animate-fade-in">
                {(
                  run.approval.proposed_actions as Array<
                    Record<string, unknown>
                  >
                ).map((action, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-border/20 bg-background/50 p-2.5 text-xs"
                  >
                    {action.type === "review_comment" && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-muted-foreground/60">
                            {String(action.file)}:{String(action.line)}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[9px] px-1 py-0",
                              action.severity === "high"
                                ? "border-red-500/30 text-red-400"
                                : action.severity === "medium"
                                  ? "border-amber-500/30 text-amber-400"
                                  : "border-blue-500/30 text-blue-400",
                            )}
                          >
                            {String(action.severity)}
                          </Badge>
                        </div>
                        <p className="text-muted-foreground/70 leading-relaxed">
                          {String(action.message)}
                        </p>
                      </div>
                    )}
                    {action.type === "github_issue" && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground/90">
                            {String(action.title)}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[9px] px-1 py-0",
                              action.severity === "high"
                                ? "border-red-500/30 text-red-400"
                                : "border-amber-500/30 text-amber-400",
                            )}
                          >
                            {String(action.severity)}
                          </Badge>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={() => onApprove(run.id)}
            className="flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-400 transition-colors hover:bg-emerald-500/20"
          >
            <CheckCircle2 className="h-3 w-3" />
            Approve
          </button>
          <button
            onClick={() => onReject(run.id)}
            className="flex items-center gap-1.5 rounded-md bg-red-500/10 border border-red-500/20 px-3 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/20"
          >
            <XCircle className="h-3 w-3" />
            Reject
          </button>
          <button className="flex items-center gap-1.5 rounded-md border border-border/30 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/10 hover:text-foreground">
            <MessageSquare className="h-3 w-3" />
            Discuss
          </button>
          <span className="text-[10px] text-muted-foreground/40 ml-auto">
            {formatRelativeTime(run.started_at)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Template Card ───────────────────────────────────────────────────────────

function TemplateCard({ template }: { template: FlowTemplate }) {
  const TriggerIcon = TRIGGER_ICONS[template.trigger.type];

  return (
    <Link href={`/flows/new?template=${template.id}`}>
      <button className="group flex flex-col gap-2.5 rounded-xl border border-dashed border-border/60 bg-muted/10 p-4 text-left transition-all hover:border-border hover:bg-muted/20 w-full">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/30 text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
            <TriggerIcon className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold tracking-tight text-foreground/80 group-hover:text-foreground transition-colors">
            {template.name}
          </span>
          <Badge
            variant="outline"
            className="text-[8px] px-1 py-0 ml-auto border-border/30 text-muted-foreground/50"
          >
            {CATEGORY_LABELS[template.category]}
          </Badge>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {template.description}
        </p>
        <div className="flex items-center gap-0 mt-auto">
          {template.steps.map((step, i) => {
            const style = STEP_STYLES[step.type];
            return (
              <div key={step.id} className="flex items-center">
                <div
                  className={cn(
                    "h-2 w-2 rounded-full border",
                    style.bg,
                    style.border,
                  )}
                />
                {i < template.steps.length - 1 && (
                  <div className="h-px w-3 bg-border/50" />
                )}
              </div>
            );
          })}
        </div>
      </button>
    </Link>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function FlowsPage() {
  const { currentWorkspace } = useWorkspace();
  const { currentProject } = useProject();
  const projectId = currentProject?.id ?? "";
  const { flows, templates, flowsLoading: loading } = useGetFlows(projectId);
  const { approvals, approvalsLoading } = useGetFlowApprovals(projectId);
  const approveFlow = useApproveFlow();
  const rejectFlow = useRejectFlow();

  const handleApprove = (runId: string) => approveFlow.mutate(runId);
  const handleReject = (runId: string) => rejectFlow.mutate({ runId });

  const activeFlows = useMemo(
    () => flows.filter((f) => f.status === "active"),
    [flows],
  );
  const inactiveFlows = useMemo(
    () => flows.filter((f) => f.status !== "active"),
    [flows],
  );

  if (!currentWorkspace) {
    return (
      <div className="flex items-center justify-center h-full animate-fade-in">
        <div className="text-center space-y-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/30 ring-4 ring-muted/10 mx-auto">
            <Workflow className="h-6 w-6 text-muted-foreground/30" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              Select a workspace
            </p>
            <p className="text-xs text-muted-foreground/60 mt-0.5">
              to view automation flows
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <FlowsSkeleton />;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Flows</h1>
          </div>
          <Link
            href="/flows/new"
            className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-3.5 w-3.5" />
            New Flow
          </Link>
        </div>

        {/* Pending Approvals */}
        {!approvalsLoading && approvals.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                Pending Approvals
              </h2>
              <Badge className="text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-400 border-amber-500/20">
                {approvals.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {approvals.map((run) => (
                <PendingApprovalCard
                  key={run.id}
                  run={run}
                  flows={flows}
                  onApprove={handleApprove}
                  onReject={handleReject}
                />
              ))}
            </div>
          </div>
        )}

        {/* Active Flows */}
        {activeFlows.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
              Active Flows
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {activeFlows.map((flow) => (
                <FlowCard key={flow.id} flow={flow} />
              ))}
            </div>
          </div>
        )}

        {/* Inactive Flows */}
        {inactiveFlows.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
              Disabled / Draft
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {inactiveFlows.map((flow) => (
                <FlowCard key={flow.id} flow={flow} />
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {flows.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/20 ring-4 ring-muted/10">
              <Workflow className="h-6 w-6 text-muted-foreground/30" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground">
                No flows yet
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1 max-w-xs">
                Create your first automation flow from a template below.
              </p>
            </div>
          </div>
        )}

        {/* Templates */}
        <div className="space-y-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
            Templates
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {templates.map((tmpl) => (
              <TemplateCard key={tmpl.id} template={tmpl} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
