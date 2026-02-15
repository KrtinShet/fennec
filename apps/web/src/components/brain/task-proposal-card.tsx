"use client";

import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import {
  Check,
  X,
  Loader2,
  DollarSign,
  Brain,
  GitBranch,
  ListChecks,
} from "lucide-react";
import { useApproveProposals } from "@/api/brain";

// ─── Types ──────────────────────────────────────────────────────────────────

interface TaskProposal {
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  acceptanceCriteria: string[];
  estimatedCost: number;
  suggestedModel: string;
  status: "proposed" | "approved" | "dismissed";
}

interface TaskProposalCardProps {
  threadId: string;
  workspaceId: string;
  projectId: string;
  proposals: TaskProposal[];
  onApproved?: () => void;
}

// ─── Model Color Configuration ────────────────────────────────────────────

const MODEL_COLORS: Record<string, string> = {
  opus: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  sonnet: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  haiku: "bg-purple-500/10 text-purple-400 border-purple-500/20",
};

function getModelColor(suggestedModel: string): string {
  const normalized = suggestedModel.toLowerCase();
  if (normalized.includes("opus")) return MODEL_COLORS.opus;
  if (normalized.includes("sonnet")) return MODEL_COLORS.sonnet;
  if (normalized.includes("haiku")) return MODEL_COLORS.haiku;
  return "bg-muted/50 text-muted-foreground border-border/40";
}

// ─── Dependency Graph Visualization ────────────────────────────────────────

function DependencyGraph({
  proposals,
}: {
  proposals: { id: string; title: string; dependencies: string[] }[];
}) {
  const hasAnyDependencies = proposals.some((p) => p.dependencies.length > 0);

  if (!hasAnyDependencies) {
    return (
      <div className="text-[10px] text-muted-foreground/50 italic">
        No dependencies
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {proposals
        .filter((p) => p.dependencies.length > 0)
        .map((proposal) => (
          <div key={proposal.id} className="flex items-start gap-2">
            <GitBranch className="h-3 w-3 text-muted-foreground/50 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-muted-foreground/70 truncate">
                {proposal.title}
              </p>
              <div className="flex flex-wrap gap-1 mt-1">
                {proposal.dependencies.map((depId) => {
                  const depTask = proposals.find((p) => p.id === depId);
                  return (
                    <Badge
                      key={depId}
                      variant="secondary"
                      className="text-[9px] px-1.5 py-0 font-mono bg-muted/60"
                    >
                      {depTask?.title || depId}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
    </div>
  );
}

// ─── Individual Proposal Item ──────────────────────────────────────────────

function ProposalItem({
  proposal,
  isSelected,
  onToggle,
}: {
  proposal: TaskProposal;
  isSelected: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={cn(
        "rounded-lg border transition-all duration-200",
        isSelected
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-border/40 bg-background/60",
      )}
    >
      <div className="p-3">
        {/* Header row */}
        <div className="flex items-start gap-2.5">
          <Checkbox
            checked={isSelected}
            onCheckedChange={onToggle}
            className="mt-0.5"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h4
                className="text-[13px] font-medium leading-snug cursor-pointer hover:text-primary transition-colors"
                onClick={() => setExpanded(!expanded)}
              >
                {proposal.title}
              </h4>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] px-1.5 py-0 font-medium shrink-0",
                  getModelColor(proposal.suggestedModel),
                )}
              >
                {proposal.suggestedModel}
              </Badge>
            </div>

            {/* Cost estimate */}
            {proposal.estimatedCost > 0 && (
              <div className="flex items-center gap-1 mb-2">
                <DollarSign className="h-3 w-3 text-muted-foreground/50" />
                <span className="text-[11px] text-muted-foreground/70 font-mono tabular-nums">
                  ${proposal.estimatedCost.toFixed(2)} estimated
                </span>
              </div>
            )}

            {/* Expanded content */}
            {expanded && (
              <div className="space-y-2.5 mt-2.5 pt-2.5 border-t border-border/30">
                {/* Description */}
                {proposal.description && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {proposal.description}
                  </p>
                )}

                {/* Dependencies */}
                {proposal.dependencies.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
                      Dependencies
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {proposal.dependencies.map((dep, i) => (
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

                {/* Acceptance Criteria */}
                {proposal.acceptanceCriteria.length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-1.5">
                      Acceptance Criteria
                    </p>
                    <ul className="space-y-1">
                      {proposal.acceptanceCriteria.map((criterion, i) => (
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
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────

export function TaskProposalCard({
  threadId,
  workspaceId,
  projectId,
  proposals,
  onApproved,
}: TaskProposalCardProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(proposals.filter((p) => p.status === "approved").map((p) => p.id)),
  );
  const approveProposals = useApproveProposals();

  const allSelected = selectedIds.size === proposals.length;
  const noneSelected = selectedIds.size === 0;

  const selectedProposals = useMemo(
    () => proposals.filter((p) => selectedIds.has(p.id)),
    [proposals, selectedIds],
  );

  const totalCost = useMemo(
    () => selectedProposals.reduce((sum, p) => sum + (p.estimatedCost || 0), 0),
    [selectedProposals],
  );

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(proposals.map((p) => p.id)));
    }
  };

  const handleToggle = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  const handleApprove = async () => {
    const approvedProposals = proposals.map((p) => ({
      ...p,
      status: selectedIds.has(p.id) ? ("approved" as const) : p.status,
    }));

    try {
      await approveProposals.mutateAsync({
        threadId,
        workspaceId,
        projectId,
        proposals: approvedProposals,
      });
      onApproved?.();
    } catch (error) {
      console.error("Failed to approve proposals:", error);
    }
  };

  return (
    <Card className="my-3 border-primary/15 bg-gradient-to-br from-card/80 to-card/60 backdrop-blur-sm shadow-sm">
      <CardContent className="p-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10">
              <Brain className="h-4 w-4 text-primary/70" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Brain Agent Proposals</h3>
              <p className="text-[11px] text-muted-foreground/60">
                {proposals.length} {proposals.length === 1 ? "task" : "tasks"}{" "}
                proposed
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[10px] font-medium border-border/40 bg-background/50"
          >
            Task Decomposition
          </Badge>
        </div>

        {/* Select All Toggle */}
        <div className="flex items-center gap-2 pb-2 border-b border-border/30">
          <Checkbox
            checked={allSelected}
            onCheckedChange={handleToggleAll}
            className="shrink-0"
          />
          <label
            className="text-xs font-medium text-muted-foreground cursor-pointer select-none"
            onClick={handleToggleAll}
          >
            {allSelected ? "Deselect All" : "Select All"}
          </label>
          {!noneSelected && (
            <span className="text-[11px] text-muted-foreground/50">
              ({selectedIds.size} selected)
            </span>
          )}
        </div>

        {/* Proposal List */}
        <div className="space-y-2">
          {proposals.map((proposal) => (
            <ProposalItem
              key={proposal.id}
              proposal={proposal}
              isSelected={selectedIds.has(proposal.id)}
              onToggle={() => handleToggle(proposal.id)}
            />
          ))}
        </div>

        {/* Dependency Graph */}
        <div className="rounded-lg border border-border/30 bg-muted/20 p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <GitBranch className="h-3.5 w-3.5 text-muted-foreground/60" />
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              Dependencies
            </h4>
          </div>
          <DependencyGraph proposals={proposals} />
        </div>

        {/* Total Cost & Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-border/30">
          <div className="flex items-center gap-2">
            {totalCost > 0 && (
              <div className="flex items-center gap-1 text-sm font-semibold text-primary">
                <DollarSign className="h-4 w-4" />
                {totalCost.toFixed(2)}
                <span className="text-[10px] text-muted-foreground/60 font-normal ml-0.5">
                  total est.
                </span>
              </div>
            )}
            {!noneSelected && (
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
                <ListChecks className="h-3 w-3" />
                {selectedIds.size} of {proposals.length}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds(new Set())}
              disabled={noneSelected || approveProposals.isPending}
              className={cn(
                "h-8 px-3 text-xs font-medium text-muted-foreground/60 rounded-lg",
                "hover:bg-destructive/10 hover:text-destructive",
              )}
            >
              <X className="mr-1 h-3 w-3" />
              Clear
            </Button>
            <Button
              size="sm"
              onClick={handleApprove}
              disabled={noneSelected || approveProposals.isPending}
              className={cn(
                "h-8 px-4 text-xs font-medium rounded-lg",
                "bg-emerald-600 text-white hover:bg-emerald-500",
              )}
            >
              {approveProposals.isPending ? (
                <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
              ) : (
                <Check className="mr-1.5 h-3 w-3" />
              )}
              Approve & Execute
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
