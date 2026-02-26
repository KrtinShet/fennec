import { useState, useEffect, useCallback } from "react";
import { api } from "../../lib/api.js";
import type { Proposal } from "../../lib/types.js";
import { Card, Button } from "../ui/index.js";

/* ─── Props ──────────────────────────────────────────────── */

interface ProposalStepProps {
  ideaId: string;
  projectId: string;
  onComplete: () => void;
}

/* ─── ProposalStep ───────────────────────────────────────── */

export function ProposalStep({ ideaId, projectId, onComplete }: ProposalStepProps) {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchProposal = useCallback(async () => {
    try {
      const proposals = await api.proposals.list({ ideaId });
      if (proposals.length > 0) {
        const p = proposals[0]!;
        setProposal(p);
        setTitle(p.title);
        setDescription(p.description ?? "");
      }
    } catch {
      // no proposals yet
    } finally {
      setLoading(false);
    }
  }, [ideaId]);

  useEffect(() => {
    void fetchProposal();
  }, [fetchProposal]);

  // Pre-fill title from idea on mount
  useEffect(() => {
    if (!proposal && !title) {
      api.ideas.get(ideaId).then((idea) => {
        setTitle(idea.title);
      }).catch(() => { /* ignore */ });
    }
  }, [ideaId, proposal, title]);

  async function handleCreate() {
    setSaving(true);
    try {
      const p = await api.proposals.create({
        projectId,
        ideaId,
        title,
        description: description || undefined,
      });
      setProposal(p);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!proposal) return;
    setSaving(true);
    try {
      const updated = await api.proposals.submit(proposal.id);
      setProposal(updated);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate() {
    if (!proposal) return;
    setSaving(true);
    try {
      const updated = await api.proposals.update(proposal.id, { title, description });
      setProposal(updated);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-xs text-cream-500/40">Loading proposals...</p>
      </div>
    );
  }

  // Approved
  if (proposal?.status === "approved") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/20">
          <svg className="h-5 w-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm font-medium text-cream-200">Proposal Approved</p>
        <p className="text-xs text-cream-500">{proposal.title}</p>
        {proposal.reviewNote && (
          <p className="text-xs text-teal-400 italic">{proposal.reviewNote}</p>
        )}
        <Button variant="secondary" onClick={onComplete}>Done</Button>
      </div>
    );
  }

  // Submitted / pending review
  if (proposal?.status === "pending") {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-500/10">
          <div className="h-3 w-3 rounded-full bg-teal-400 animate-pulse-dot" />
        </div>
        <p className="text-sm text-cream-300">Waiting for review...</p>
        <p className="text-xs text-cream-500">{proposal.title}</p>
        <Button variant="secondary" onClick={onComplete}>
          Continue to Review
        </Button>
      </div>
    );
  }

  // Rejected — allow editing + resubmitting
  if (proposal?.status === "rejected") {
    return (
      <div className="flex flex-col gap-4 px-5 py-4">
        <Card className="border-fennec-red-700/30 bg-fennec-red-900/20 p-4">
          <p className="text-xs font-medium text-fennec-red-300">Proposal Rejected</p>
          {proposal.reviewNote && (
            <p className="mt-1 text-xs text-fennec-red-400/80">{proposal.reviewNote}</p>
          )}
        </Card>

        <div className="flex flex-col gap-3">
          <label className="text-xs font-medium text-cream-400">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 outline-none focus:border-teal-500/40 transition-colors"
          />

          <label className="text-xs font-medium text-cream-400">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 outline-none focus:border-teal-500/40 transition-colors resize-none"
          />

          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => void handleUpdate()} disabled={saving}>
              Save Draft
            </Button>
            <Button variant="secondary" onClick={() => void handleSubmit()} disabled={saving || !title.trim()}>
              {saving ? "Submitting..." : "Resubmit for Review"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Draft exists — edit + submit
  if (proposal?.status === "draft") {
    return (
      <div className="flex flex-col gap-3 px-5 py-4">
        <p className="text-xs text-cream-500">Edit your proposal draft and submit for review.</p>

        <label className="text-xs font-medium text-cream-400">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 outline-none focus:border-teal-500/40 transition-colors"
        />

        <label className="text-xs font-medium text-cream-400">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 outline-none focus:border-teal-500/40 transition-colors resize-none"
        />

        <div className="flex gap-2 justify-end pt-2">
          <Button variant="ghost" onClick={() => void handleUpdate()} disabled={saving}>
            Save Draft
          </Button>
          <Button variant="secondary" onClick={() => void handleSubmit()} disabled={saving || !title.trim()}>
            {saving ? "Submitting..." : "Submit for Review"}
          </Button>
        </div>
      </div>
    );
  }

  // No proposal — create form
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <p className="text-xs text-cream-500">Create a proposal to formalize this idea into an actionable plan.</p>

      <label className="text-xs font-medium text-cream-400">Title</label>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Proposal title"
        className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors"
      />

      <label className="text-xs font-medium text-cream-400">Description</label>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={5}
        placeholder="Describe the proposal..."
        className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors resize-none"
      />

      <div className="flex justify-end pt-2">
        <Button variant="secondary" onClick={() => void handleCreate()} disabled={saving || !title.trim()}>
          {saving ? "Creating..." : "Create Proposal"}
        </Button>
      </div>
    </div>
  );
}
