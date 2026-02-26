import { useState, useEffect, useCallback } from "react";
import { api } from "../../lib/api.js";
import type { Proposal } from "../../lib/types.js";
import { Card, Button } from "../ui/index.js";

/* ─── Props ──────────────────────────────────────────────── */

interface ReviewStepProps {
  ideaId: string;
  onComplete: () => void;
}

/* ─── ReviewStep ─────────────────────────────────────────── */

export function ReviewStep({ ideaId, onComplete }: ReviewStepProps) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchProposal = useCallback(async () => {
    try {
      const proposals = await api.proposals.list({ ideaId });
      // Find submitted or most recent
      const submitted = proposals.find((p) => p.status === "pending");
      setProposal(submitted ?? proposals[0] ?? null);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [ideaId]);

  useEffect(() => {
    void fetchProposal();
  }, [fetchProposal]);

  async function handleApprove() {
    if (!proposal) return;
    setSaving(true);
    try {
      await api.proposals.approve(proposal.id);
      onComplete();
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    if (!proposal || !reviewNote.trim()) return;
    setSaving(true);
    try {
      await api.proposals.reject(proposal.id, reviewNote.trim());
      await fetchProposal();
      setRejecting(false);
      setReviewNote("");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-xs text-cream-500/40">Loading review...</p>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16">
        <p className="text-sm text-cream-400">No proposal to review yet.</p>
        <p className="text-xs text-cream-500">Go back and create a proposal first.</p>
      </div>
    );
  }

  // Already approved
  if (proposal.status === "approved") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/20">
          <svg className="h-5 w-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm font-medium text-cream-200">Proposal Approved</p>
        <Button variant="secondary" onClick={onComplete}>Done</Button>
      </div>
    );
  }

  // Already rejected
  if (proposal.status === "rejected") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <Card className="border-fennec-red-700/30 bg-fennec-red-900/20 p-4 max-w-sm text-center">
          <p className="text-xs font-medium text-fennec-red-300">Rejected</p>
          {proposal.reviewNote && (
            <p className="mt-1 text-xs text-fennec-red-400/80">{proposal.reviewNote}</p>
          )}
        </Card>
        <p className="text-xs text-cream-500">Return to the Proposal step to revise and resubmit.</p>
      </div>
    );
  }

  // Draft — not submitted yet
  if (proposal.status === "draft") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16">
        <p className="text-sm text-cream-400">This proposal hasn't been submitted yet.</p>
        <p className="text-xs text-cream-500">Go back and submit the proposal for review first.</p>
      </div>
    );
  }

  // Pending review — show approve/reject
  return (
    <div className="flex flex-col gap-4 px-5 py-4">
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-cream-100">{proposal.title}</h3>
        {proposal.description && (
          <p className="mt-2 text-xs text-cream-400 leading-relaxed whitespace-pre-wrap">
            {proposal.description}
          </p>
        )}
      </Card>

      {!rejecting ? (
        <div className="flex gap-3 justify-end">
          <Button
            variant="danger"
            onClick={() => setRejecting(true)}
            disabled={saving}
          >
            Reject
          </Button>
          <Button
            variant="secondary"
            onClick={() => void handleApprove()}
            disabled={saving}
          >
            {saving ? "Approving..." : "Approve"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="text-xs font-medium text-cream-400">Rejection reason</label>
          <textarea
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            rows={3}
            placeholder="Explain why this proposal is being rejected..."
            className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/40 outline-none focus:border-fennec-red-500/40 transition-colors resize-none"
            autoFocus
          />
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setRejecting(false)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => void handleReject()}
              disabled={saving || !reviewNote.trim()}
            >
              {saving ? "Rejecting..." : "Submit Rejection"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
