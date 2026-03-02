"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { Badge, Button, Card, EmptyState } from "@/components/ui";
import { usePermissions } from "@/hooks/use-auth";
import type { Proposal, ProposalStatus } from "@/lib/types";
import { WorkflowBreadcrumb } from "@/components/workflow-breadcrumb";

const STATUS_BADGE: Record<ProposalStatus, { variant: "teal" | "red" | "muted" | "default" | "outline" }> = {
  draft: { variant: "muted" },
  pending: { variant: "default" },
  approved: { variant: "teal" },
  rejected: { variant: "red" },
};

export default function ProposalDetailPage({
  params,
}: {
  params: Promise<{ id: string; proposalId: string }>;
}) {
  const { id, proposalId } = use(params);
  const queryClient = useQueryClient();
  const toast = useToast();

  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const { allowed: canManage, reason: manageReason } = usePermissions("developer");

  useEffect(() => {
    setLoading(true);
    api.proposals
      .get(proposalId)
      .then(setProposal)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [proposalId]);

  const refresh = useCallback(async () => {
    try {
      const data = await api.proposals.get(proposalId);
      setProposal(data);
      void queryClient.invalidateQueries({ queryKey: ["proposals"] });
    } catch {
      // ignore
    }
  }, [proposalId, queryClient]);

  async function handleSubmit() {
    setActing(true);
    try {
      await api.proposals.submit(proposalId);
      toast.success("Proposal submitted for review");
      await refresh();
    } catch {
      toast.error("Failed to submit proposal");
      setError("Failed to submit");
    } finally {
      setActing(false);
    }
  }

  async function handleApprove() {
    setActing(true);
    try {
      await api.proposals.approve(proposalId);
      toast.success("Proposal approved");
      await refresh();
    } catch {
      toast.error("Failed to approve proposal");
      setError("Failed to approve");
    } finally {
      setActing(false);
    }
  }

  async function handleReject() {
    if (!rejectReason.trim()) return;
    setActing(true);
    try {
      await api.proposals.reject(proposalId, rejectReason.trim());
      setShowRejectForm(false);
      setRejectReason("");
      toast.success("Proposal rejected");
      await refresh();
    } catch {
      toast.error("Failed to reject proposal");
      setError("Failed to reject");
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-6 space-y-4">
          <div className="h-6 w-1/3 rounded bg-bg-sunken animate-shimmer" />
          <div className="h-4 w-2/3 rounded bg-bg-sunken animate-shimmer" />
          <div className="h-40 w-full rounded bg-bg-sunken animate-shimmer" />
        </div>
      </div>
    );
  }

  if (error && !proposal) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState title="Error" description={error} />
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <EmptyState title="Proposal not found" />
      </div>
    );
  }

  const badge = STATUS_BADGE[proposal.status];

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-3xl px-6 py-6 space-y-6">
        {/* SDLC Breadcrumb */}
        <WorkflowBreadcrumb
          currentStage="proposal"
          projectId={id}
          ideaId={proposal.ideaId ?? undefined}
          proposalId={proposal.id}
        />

        {/* Header */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-lg font-semibold text-text-primary">{proposal.title}</h1>
            <Badge variant={badge.variant}>{proposal.status}</Badge>
          </div>
          <div className="flex items-center gap-3 mt-1 text-xs text-text-muted">
            <span className="font-mono">#{proposal.id.slice(0, 8)}</span>
            <span>{relativeTime(proposal.createdAt)}</span>
            {proposal.ideaId && (
              <Link href={`/projects/${id}/ideas`} className="hover:text-teal-400 transition-colors">
                Idea: <span className="font-mono">{proposal.ideaId.slice(0, 8)}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Content */}
        <Card className="p-5">
          {proposal.description ? (
            <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap">
              {proposal.description}
            </p>
          ) : (
            <p className="text-sm text-text-muted italic">No description provided</p>
          )}
        </Card>

        {/* Review note */}
        {proposal.reviewNote && (
          <Card className="p-5 border-l-2 border-l-teal-500/50">
            <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted block mb-2">
              Review Note
            </span>
            <p className="text-sm text-text-secondary leading-relaxed">{proposal.reviewNote}</p>
          </Card>
        )}

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-fennec-red-700/30 bg-fennec-red-900/20 px-4 py-2">
            <span className="text-xs text-fennec-red-400">{error}</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3">
          {canManage ? (
            <>
              {proposal.status === "draft" && (
                <Button size="sm" variant="secondary" onClick={() => void handleSubmit()} disabled={acting}>
                  {acting ? "Submitting..." : "Submit for Review"}
                </Button>
              )}

              {proposal.status === "pending" && (
                <>
                  <button
                    onClick={() => {
                      if (!confirmApprove) {
                        setConfirmApprove(true);
                        setTimeout(() => setConfirmApprove(false), 3000);
                        return;
                      }
                      void handleApprove();
                    }}
                    disabled={acting}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      confirmApprove
                        ? "bg-teal-500 text-white animate-pulse"
                        : "bg-teal-500/10 text-teal-400 hover:bg-teal-500/20 border border-teal-500/20"
                    }`}
                  >
                    {confirmApprove ? "Confirm approve?" : "Approve"}
                  </button>
                  <button
                    onClick={() => {
                      if (!confirmReject) {
                        setConfirmReject(true);
                        setTimeout(() => setConfirmReject(false), 3000);
                        return;
                      }
                      setShowRejectForm(!showRejectForm);
                    }}
                    disabled={acting}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                      confirmReject
                        ? "bg-fennec-red-500 text-white animate-pulse"
                        : "bg-fennec-red-500/10 text-fennec-red-400 hover:bg-fennec-red-500/20 border border-fennec-red-500/20"
                    }`}
                  >
                    {confirmReject ? "Confirm reject?" : "Reject"}
                  </button>
                </>
              )}
            </>
          ) : (
            (proposal.status === "draft" || proposal.status === "pending") && (
              <span className="text-xs text-text-muted" title={manageReason}>
                {manageReason}
              </span>
            )
          )}
        </div>

        {/* Next Step: Decompose */}
        {proposal.status === "approved" && (
          <Card className="p-5 border-l-2 border-l-teal-500">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-text-primary">Ready to decompose</p>
                <p className="text-xs text-text-muted mt-0.5">Break this proposal into executable tasks for AI agents</p>
              </div>
              <Link
                href={`/projects/${id}/decompose?intent=${encodeURIComponent(proposal.title)}&proposalId=${proposal.id}`}
                className="shrink-0 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-500 transition-colors"
              >
                Decompose into Tasks
              </Link>
            </div>
          </Card>
        )}

        {/* Reject form */}
        {showRejectForm && (
          <Card className="p-4 space-y-3">
            <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted block">
              Rejection Reason
            </label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-fennec-red-500/50 focus:outline-none resize-none"
              placeholder="Explain why this proposal is being rejected..."
            />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="danger" onClick={() => void handleReject()} disabled={acting || !rejectReason.trim()}>
                Confirm Rejection
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShowRejectForm(false)}>
                Cancel
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
