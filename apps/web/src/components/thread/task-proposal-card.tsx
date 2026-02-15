"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Check,
  X,
  Pencil,
  GitBranch,
  Cpu,
  DollarSign,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type ProposalStatus = "proposed" | "approved" | "dismissed";

interface TaskProposal {
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  estimatedCost: number;
  suggestedModel: string;
  status: ProposalStatus;
}

interface TaskProposalCardProps {
  proposal: TaskProposal;
  allProposals?: TaskProposal[];
  onApprove?: (id: string) => void;
  onDismiss?: (id: string) => void;
  onEdit?: (id: string, updates: Partial<TaskProposal>) => void;
  className?: string;
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ProposalStatus }) {
  const variants: Record<ProposalStatus, { label: string; className: string }> =
    {
      proposed: {
        label: "Proposed",
        className: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
      },
      approved: {
        label: "Approved",
        className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      },
      dismissed: {
        label: "Dismissed",
        className: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
      },
    };

  const v = variants[status];
  return (
    <Badge variant="outline" className={cn("text-[10px] px-1.5", v.className)}>
      {v.label}
    </Badge>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TaskProposalCard({
  proposal,
  allProposals = [],
  onApprove,
  onDismiss,
  onEdit,
  className,
}: TaskProposalCardProps) {
  const [expanded, setExpanded] = useState(false);
  const isActionable = proposal.status === "proposed";

  // Resolve dependency names
  const depNames = proposal.dependencies
    .map((depId) => {
      const dep = allProposals.find((p) => p.id === depId);
      return dep?.title ?? depId;
    })
    .filter(Boolean);

  // Check if dependencies are all approved
  const depsApproved = proposal.dependencies.every((depId) => {
    const dep = allProposals.find((p) => p.id === depId);
    return dep?.status === "approved";
  });

  return (
    <div
      className={cn(
        "rounded-lg border border-border/30 bg-card/50 p-3 transition-colors",
        proposal.status === "dismissed" && "opacity-50",
        proposal.status === "approved" && "border-emerald-500/20",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <StatusBadge status={proposal.status} />
            <span className="text-[10px] text-muted-foreground/40 font-mono">
              {proposal.id}
            </span>
          </div>
          <h4 className="text-sm font-medium text-foreground/90 leading-tight">
            {proposal.title}
          </h4>
        </div>

        <button
          onClick={() => setExpanded(!expanded)}
          className="p-1 text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
        >
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Meta row */}
      <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground/40">
        <span className="flex items-center gap-1">
          <Cpu className="h-2.5 w-2.5" />
          {proposal.suggestedModel}
        </span>
        <span className="flex items-center gap-1">
          <DollarSign className="h-2.5 w-2.5" />
          ~$
          {proposal.estimatedCost.toFixed(2)}
        </span>
        {depNames.length > 0 && (
          <span className="flex items-center gap-1">
            <GitBranch className="h-2.5 w-2.5" />
            {depNames.length} dep{depNames.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Expanded content */}
      {expanded && (
        <div className="mt-3 space-y-3 border-t border-border/20 pt-3">
          {/* Description */}
          <p className="text-xs text-muted-foreground/60 leading-relaxed">
            {proposal.description}
          </p>

          {/* Dependencies */}
          {depNames.length > 0 && (
            <div>
              <span className="text-[10px] font-medium text-muted-foreground/50 uppercase tracking-wider">
                Dependencies
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {depNames.map((name, i) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="text-[10px] bg-zinc-800/50 border-border/20"
                  >
                    {name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Acceptance Criteria */}
          {proposal.acceptanceCriteria.length > 0 && (
            <div>
              <span className="text-[10px] font-medium text-muted-foreground/50 uppercase tracking-wider">
                Acceptance Criteria
              </span>
              <ul className="mt-1 space-y-0.5">
                {proposal.acceptanceCriteria.map((criterion, i) => (
                  <li
                    key={i}
                    className="text-[11px] text-muted-foreground/50 flex items-start gap-1.5"
                  >
                    <span className="text-muted-foreground/30 mt-0.5">•</span>
                    {criterion}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {isActionable && (
        <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-border/10">
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
            onClick={() => onApprove?.(proposal.id)}
            disabled={!depsApproved && depNames.length > 0}
            title={
              !depsApproved && depNames.length > 0
                ? "Approve dependencies first"
                : undefined
            }
          >
            <Check className="h-3 w-3 mr-1" />
            Approve
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px] text-muted-foreground/50 hover:text-foreground/70"
            onClick={() => onEdit?.(proposal.id, {})}
          >
            <Pencil className="h-3 w-3 mr-1" />
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-6 px-2 text-[11px] text-red-400/60 hover:text-red-400 hover:bg-red-500/10"
            onClick={() => onDismiss?.(proposal.id)}
          >
            <X className="h-3 w-3 mr-1" />
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Batch Component ──────────────────────────────────────────────────────────

interface TaskProposalListProps {
  proposals: TaskProposal[];
  onApprove?: (id: string) => void;
  onDismiss?: (id: string) => void;
  onEdit?: (id: string, updates: Partial<TaskProposal>) => void;
  onApproveAll?: () => void;
  onDismissAll?: () => void;
  className?: string;
}

export function TaskProposalList({
  proposals,
  onApprove,
  onDismiss,
  onEdit,
  onApproveAll,
  onDismissAll,
  className,
}: TaskProposalListProps) {
  const pendingCount = proposals.filter((p) => p.status === "proposed").length;
  const approvedCount = proposals.filter((p) => p.status === "approved").length;
  const totalCost = proposals
    .filter((p) => p.status !== "dismissed")
    .reduce((sum, p) => sum + p.estimatedCost, 0);

  return (
    <div className={cn("space-y-3", className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-medium text-foreground/70">
            Task Proposals
          </h3>
          <Badge
            variant="outline"
            className="text-[10px] bg-zinc-800/50 border-border/20"
          >
            {approvedCount}/{proposals.length} approved
          </Badge>
          <span className="text-[10px] text-muted-foreground/30">
            ~${totalCost.toFixed(2)} est.
          </span>
        </div>

        {pendingCount > 0 && (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-[11px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
              onClick={onApproveAll}
            >
              <Check className="h-3 w-3 mr-1" />
              Approve All ({pendingCount})
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-[11px] text-red-400/60 hover:text-red-400 hover:bg-red-500/10"
              onClick={onDismissAll}
            >
              <X className="h-3 w-3 mr-1" />
              Dismiss All
            </Button>
          </div>
        )}
      </div>

      {/* Cards */}
      <div className="space-y-2">
        {proposals.map((proposal) => (
          <TaskProposalCard
            key={proposal.id}
            proposal={proposal}
            allProposals={proposals}
            onApprove={onApprove}
            onDismiss={onDismiss}
            onEdit={onEdit}
          />
        ))}
      </div>
    </div>
  );
}
