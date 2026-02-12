"use client";

import { useState } from "react";
import {
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  GitPullRequest,
  Clock,
  Bug,
  MessageSquare,
  Check,
  X,
  FileCode,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FlowRun } from "@/types/flow";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// ─── Proposed Action Renderers ───────────────────────────────────────────────

interface ReviewComment {
  file: string;
  line: number;
  severity: string;
  message: string;
}

interface GithubIssue {
  title: string;
  severity: string;
  description: string;
}

function isReviewComment(item: unknown): item is ReviewComment {
  return (
    typeof item === "object" &&
    item !== null &&
    "file" in item &&
    "line" in item &&
    "message" in item
  );
}

function isGithubIssue(item: unknown): item is GithubIssue {
  return (
    typeof item === "object" &&
    item !== null &&
    "title" in item &&
    "description" in item &&
    !("file" in item)
  );
}

function ReviewCommentItem({ comment }: { comment: ReviewComment }) {
  const severityColors: Record<string, string> = {
    high: "text-red-400 bg-red-500/10 border-red-500/20",
    medium: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    low: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    suggestion: "text-zinc-400 bg-zinc-500/10 border-zinc-500/20",
  };

  return (
    <div className="rounded-md border border-border/15 bg-muted/5 p-3 space-y-1.5">
      <div className="flex items-center gap-2">
        <FileCode className="h-3 w-3 text-muted-foreground/50 shrink-0" />
        <span className="text-[11px] font-mono text-muted-foreground/70 truncate">
          {comment.file}:{comment.line}
        </span>
        <Badge
          className={cn(
            "ml-auto text-[9px] px-1.5 py-0 h-4 rounded-sm font-medium border",
            severityColors[comment.severity] ?? severityColors.low
          )}
        >
          {comment.severity}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground/80 leading-relaxed">
        {comment.message}
      </p>
    </div>
  );
}

function GithubIssueItem({ issue }: { issue: GithubIssue }) {
  const severityColors: Record<string, string> = {
    high: "text-red-400 bg-red-500/10 border-red-500/20",
    medium: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    low: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  };

  return (
    <div className="rounded-md border border-border/15 bg-muted/5 p-3 space-y-1.5">
      <div className="flex items-center gap-2">
        <Bug className="h-3 w-3 text-muted-foreground/50 shrink-0" />
        <span className="text-xs font-medium text-foreground/80 truncate">
          {issue.title}
        </span>
        <Badge
          className={cn(
            "ml-auto text-[9px] px-1.5 py-0 h-4 rounded-sm font-medium border",
            severityColors[issue.severity] ?? severityColors.low
          )}
        >
          {issue.severity}
        </Badge>
      </div>
      <p className="text-[11px] text-muted-foreground/60 leading-relaxed">
        {issue.description}
      </p>
    </div>
  );
}

// ─── Approval Card ───────────────────────────────────────────────────────────

interface ApprovalCardProps {
  run: FlowRun;
  flowName: string;
  onApprove: () => void;
  onReject: () => void;
  onDiscuss: () => void;
}

export function ApprovalCard({
  run,
  flowName,
  onApprove,
  onReject,
  onDiscuss,
}: ApprovalCardProps) {
  const [expanded, setExpanded] = useState(false);

  const triggerLabel = run.trigger_context.pr_number
    ? `PR #${run.trigger_context.pr_number}: ${run.trigger_context.pr_title ?? ""}`
    : run.trigger_context.scheduled_at
      ? `Scheduled ${formatRelativeTime(run.trigger_context.scheduled_at)}`
      : run.trigger_context.triggered_by
        ? `Manual by ${run.trigger_context.triggered_by}`
        : "Manual trigger";

  const TriggerIcon = run.trigger_context.pr_number
    ? GitPullRequest
    : Clock;

  const proposedActions = run.approval?.proposed_actions ?? [];
  const summary = run.approval?.summary ?? "";

  return (
    <Card className="border-amber-500/20 bg-amber-500/[0.02]">
      <CardContent className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 mt-0.5">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight truncate">
                {flowName}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <TriggerIcon className="h-3 w-3 text-muted-foreground/50" />
                <span className="text-[11px] text-muted-foreground/70 truncate">
                  {triggerLabel}
                </span>
              </div>
            </div>
          </div>

          <Badge
            className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20"
          >
            Pending
          </Badge>
        </div>

        {/* AI Summary */}
        {summary && (
          <p className="text-xs text-muted-foreground/70 leading-relaxed pl-[42px]">
            {summary}
          </p>
        )}

        {/* Expandable Preview */}
        {proposedActions.length > 0 && (
          <div className="pl-[42px]">
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground/60 hover:text-muted-foreground transition-colors"
            >
              {expanded ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
              {proposedActions.length} proposed action{proposedActions.length !== 1 ? "s" : ""}
            </button>

            {expanded && (
              <div className="mt-2 space-y-2">
                {proposedActions.map((action, i) => {
                  if (isReviewComment(action)) {
                    return <ReviewCommentItem key={i} comment={action} />;
                  }
                  if (isGithubIssue(action)) {
                    return <GithubIssueItem key={i} issue={action} />;
                  }
                  return (
                    <div
                      key={i}
                      className="rounded-md border border-border/15 bg-muted/5 p-3"
                    >
                      <pre className="text-[11px] text-muted-foreground/60 font-mono overflow-x-auto whitespace-pre-wrap">
                        {JSON.stringify(action, null, 2)}
                      </pre>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pl-[42px] pt-1">
          <button
            onClick={onApprove}
            className="flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400 border border-emerald-500/25 transition-colors hover:bg-emerald-500/25"
          >
            <Check className="h-3 w-3" />
            Approve
          </button>
          <button
            onClick={onReject}
            className="flex items-center gap-1.5 rounded-md bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-400 border border-red-500/20 transition-colors hover:bg-red-500/20"
          >
            <X className="h-3 w-3" />
            Reject
          </button>
          <button
            onClick={onDiscuss}
            className="flex items-center gap-1.5 rounded-md border border-border/30 px-3 py-1.5 text-xs font-medium text-blue-400 transition-colors hover:bg-blue-500/10 hover:border-blue-500/20"
          >
            <MessageSquare className="h-3 w-3" />
            Discuss
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
