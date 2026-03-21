"use client";

import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useProposals, useProjects, useTasks } from "@/hooks/use-queries";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Card, Badge, Button, Pill, EmptyState, Skeleton, SectionHeader } from "@/components/ui";
import type { Proposal } from "@/lib/types";

/* ─── Gate Type Label ───────────────────────────────────── */

function gateTypeLabel(proposal: Proposal): string {
  if (proposal.ideaId) return "Idea Proposal";
  return "Proposal";
}

function urgencyFromAge(updatedAt: string): "critical" | "high" | "medium" {
  const ageMs = Date.now() - new Date(updatedAt).getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  if (ageHours > 24) return "critical";
  if (ageHours > 4) return "high";
  return "medium";
}

const URGENCY_COLORS = {
  critical: "red" as const,
  high: "red" as const,
  medium: "muted" as const,
};

/* ─── Approval Item ─────────────────────────────────────── */

function ApprovalItem({
  proposal,
  projectName,
  onApprove,
  onReject,
  isActing,
}: {
  proposal: Proposal;
  projectName: string;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  isActing: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const urgency = urgencyFromAge(proposal.updatedAt);

  return (
    <Card className="px-4 py-3">
      <div className="flex items-start gap-3">
        <Badge variant={URGENCY_COLORS[urgency]} size="sm">
          {urgency}
        </Badge>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
              {gateTypeLabel(proposal)}
            </span>
            <span className="text-[10px] text-text-muted/40">&middot;</span>
            <span className="text-[10px] text-text-muted">{projectName}</span>
          </div>
          <p className="mt-1 text-sm font-medium text-text-primary">{proposal.title}</p>
          {proposal.description && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="mt-1 text-[11px] text-teal-400 hover:text-teal-300 transition-colors"
            >
              {expanded ? "Hide details" : "Show details"}
            </button>
          )}
          {expanded && proposal.description && (
            <div className="mt-2 rounded-lg border border-border-subtle bg-bg-sunken px-3 py-2">
              <p className="text-xs text-text-secondary whitespace-pre-wrap leading-relaxed">
                {proposal.description}
              </p>
            </div>
          )}
          <p className="mt-1.5 text-[10px] text-text-muted/50 font-mono tabular-nums">
            {relativeTime(proposal.updatedAt)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onApprove(proposal.id)}
            disabled={isActing}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => onReject(proposal.id)}
            disabled={isActing}
          >
            Reject
          </Button>
        </div>
      </div>
    </Card>
  );
}

/* ─── Approvals Page ────────────────────────────────────── */

export default function ApprovalsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data: proposals, isLoading: proposalsLoading } = useProposals({ status: "pending" });
  const { data: projects } = useProjects();
  const { data: tasks } = useTasks();

  const [filterProject, setFilterProject] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [actingOn, setActingOn] = useState<string | null>(null);

  const projectList = projects ?? [];
  const proposalList = proposals ?? [];
  const taskList = tasks ?? [];

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projectList) {
      map.set(p.id, p.name);
    }
    return map;
  }, [projectList]);

  // Tasks in review status also count as approvals
  const reviewTasks = useMemo(() => {
    return taskList.filter((t) => t.status === "review");
  }, [taskList]);

  const filteredProposals = useMemo(() => {
    let list = [...proposalList];
    if (filterProject) {
      list = list.filter((p) => p.projectId === filterProject);
    }
    if (filterType === "idea") {
      list = list.filter((p) => !!p.ideaId);
    } else if (filterType === "direct") {
      list = list.filter((p) => !p.ideaId);
    }
    // Sort by urgency (oldest first = most urgent)
    list.sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
    return list;
  }, [proposalList, filterProject, filterType]);

  async function handleApprove(id: string) {
    setActingOn(id);
    try {
      await api.proposals.approve(id);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toast.success("Proposal approved");
    } catch {
      toast.error("Failed to approve proposal");
    } finally {
      setActingOn(null);
    }
  }

  async function handleReject(id: string) {
    setActingOn(id);
    try {
      await api.proposals.reject(id, "Rejected from approvals queue");
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
      toast.success("Proposal rejected");
    } catch {
      toast.error("Failed to reject proposal");
    } finally {
      setActingOn(null);
    }
  }

  const totalPending = filteredProposals.length + reviewTasks.length;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader
          title="Approval Queue"
          count={totalPending}
        />

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <Pill active={!filterProject} onClick={() => setFilterProject(null)}>
            All Projects
          </Pill>
          {projectList.map((p) => (
            <Pill key={p.id} active={filterProject === p.id} onClick={() => setFilterProject(p.id)}>
              {p.name}
            </Pill>
          ))}
          <span className="mx-2 h-4 w-px bg-border-subtle" />
          <Pill active={!filterType} onClick={() => setFilterType(null)}>
            All Types
          </Pill>
          <Pill active={filterType === "idea"} onClick={() => setFilterType("idea")}>
            Idea Proposals
          </Pill>
          <Pill active={filterType === "direct"} onClick={() => setFilterType("direct")}>
            Direct Proposals
          </Pill>
        </div>

        {/* Loading */}
        {proposalsLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-24 p-4">
                <Skeleton className="h-full w-full" />
              </Card>
            ))}
          </div>
        ) : totalPending === 0 ? (
          <EmptyState
            title="No pending approvals"
            description="All proposals and tasks have been reviewed. New items will appear here when submitted."
          />
        ) : (
          <div className="space-y-2">
            {/* Proposals */}
            {filteredProposals.map((proposal) => (
              <ApprovalItem
                key={proposal.id}
                proposal={proposal}
                projectName={projectMap.get(proposal.projectId) ?? "Unknown"}
                onApprove={(id) => void handleApprove(id)}
                onReject={(id) => void handleReject(id)}
                isActing={actingOn === proposal.id}
              />
            ))}

            {/* Tasks in review */}
            {reviewTasks
              .filter((t) => !filterProject || t.projectId === filterProject)
              .map((task) => (
              <Card key={task.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <Badge variant="muted" size="sm">task review</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                        Task Review
                      </span>
                      <span className="text-[10px] text-text-muted/40">&middot;</span>
                      <span className="text-[10px] text-text-muted">
                        {projectMap.get(task.projectId) ?? "Unknown"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-text-primary">{task.title}</p>
                    <p className="mt-1.5 text-[10px] text-text-muted/50 font-mono tabular-nums">
                      {relativeTime(task.updatedAt)}
                    </p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
