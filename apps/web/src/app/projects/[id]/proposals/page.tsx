"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useProposals } from "@/hooks/use-queries";
import { relativeTime } from "@/lib/format";
import { Badge, Card, EmptyState, Pill, SectionHeader } from "@/components/ui";
import { WorkflowBreadcrumb } from "@/components/workflow-breadcrumb";
import type { ProposalStatus } from "@/lib/types";

const STATUS_FILTERS: { id: ProposalStatus | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

const STATUS_BADGE: Record<ProposalStatus, { variant: "teal" | "red" | "muted" | "default" | "outline"; label: string }> = {
  draft: { variant: "muted", label: "Draft" },
  pending: { variant: "default", label: "Pending Review" },
  approved: { variant: "teal", label: "Approved" },
  rejected: { variant: "red", label: "Rejected" },
};

export default function ProposalsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [filter, setFilter] = useState<ProposalStatus | "all">("all");
  const { data: proposals, isLoading } = useProposals({
    projectId: id,
    status: filter === "all" ? undefined : filter,
  });

  const proposalList = proposals ?? [];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-5 pt-4 pb-2 border-b border-border-subtle">
        <WorkflowBreadcrumb currentStage="proposal" projectId={id} />
      </div>
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader title="Proposals" count={proposalList.length} />

        {/* Filters */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_FILTERS.map((f) => (
            <Pill key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Pill>
          ))}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
            ))}
          </div>
        ) : proposalList.length === 0 ? (
          <EmptyState
            title="No proposals"
            description={filter === "all" ? "Proposals are created from elaborated ideas" : `No proposals with status "${filter}"`}
          />
        ) : (
          <div className="space-y-1.5">
            {proposalList.map((proposal) => {
              const badge = STATUS_BADGE[proposal.status];
              return (
                <Link key={proposal.id} href={`/projects/${id}/proposals/${proposal.id}`}>
                  <Card hover className="px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-text-primary truncate">
                          {proposal.title}
                        </p>
                        {proposal.description && (
                          <p className="mt-0.5 text-xs text-text-muted line-clamp-1">
                            {proposal.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <span className="font-mono text-[10px] text-text-muted/40 tabular-nums">
                          {relativeTime(proposal.createdAt)}
                        </span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
