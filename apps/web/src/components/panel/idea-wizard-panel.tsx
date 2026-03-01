"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Badge, Button } from "@/components/ui";
import type { Idea, IdeaStatus, ElaborationRound, Proposal } from "@/lib/types";

/* ─── Step definitions ──────────────────────────────────────── */

const STEPS = ["create", "elaborate", "propose", "review"] as const;
type WizardStep = (typeof STEPS)[number];

const STEP_LABELS: Record<WizardStep, string> = {
  create: "Describe",
  elaborate: "Elaborate",
  propose: "Propose",
  review: "Review",
};

function statusToStep(status: IdeaStatus): WizardStep {
  switch (status) {
    case "open":
      return "create";
    case "elaborating":
      return "elaborate";
    case "proposal_created":
      return "propose";
    case "completed":
    case "closed":
      return "review";
  }
}

/* ─── Main panel ────────────────────────────────────────────── */

export function IdeaWizardPanel(props: Record<string, unknown>) {
  const ideaId = props.ideaId as string | undefined;
  const projectId = props.projectId as string | undefined;
  const queryClient = useQueryClient();
  const toast = useToast();

  const [idea, setIdea] = useState<Idea | null>(null);
  const [step, setStep] = useState<WizardStep>("create");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load idea data
  useEffect(() => {
    if (!ideaId) return;
    setLoading(true);
    api.ideas
      .get(ideaId)
      .then((data) => {
        setIdea(data);
        setStep(statusToStep(data.status));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load idea"))
      .finally(() => setLoading(false));
  }, [ideaId]);

  const refreshIdea = useCallback(async () => {
    if (!ideaId) return;
    try {
      const data = await api.ideas.get(ideaId);
      setIdea(data);
      setStep(statusToStep(data.status));
      void queryClient.invalidateQueries({ queryKey: ["ideas"] });
    } catch {
      // ignore refresh errors
    }
  }, [ideaId, queryClient]);

  if (!ideaId) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-text-muted">
        No idea selected
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-3 p-5 animate-fade-in">
        <div className="h-5 w-2/3 rounded bg-bg-sunken animate-shimmer" />
        <div className="h-4 w-full rounded bg-bg-sunken animate-shimmer" />
        <div className="h-32 w-full rounded bg-bg-sunken animate-shimmer mt-2" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 p-5">
        <span className="text-xs text-fennec-red-400">{error}</span>
        <button onClick={() => setError(null)} className="text-[10px] text-text-muted hover:text-text-primary">
          Dismiss
        </button>
      </div>
    );
  }

  const stepIndex = STEPS.indexOf(step);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-5 pt-5 pb-3">
        <h3 className="text-sm font-semibold text-text-primary truncate">{idea?.title ?? "Idea"}</h3>
        {idea && (
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-text-muted font-mono">#{idea.id.slice(0, 8)}</span>
            <Badge variant="outline">{idea.status}</Badge>
          </div>
        )}
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-0 px-5 pb-4">
        {STEPS.map((s, i) => {
          const isActive = i === stepIndex;
          const isPast = i < stepIndex;
          return (
            <div key={s} className="flex items-center">
              {i > 0 && (
                <div className={`h-px w-5 ${isPast ? "bg-teal-500/60" : "bg-border-default"}`} />
              )}
              <button
                onClick={() => {
                  if (i <= stepIndex) setStep(s);
                }}
                disabled={i > stepIndex}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? "bg-teal-500/20 text-teal-300 border border-teal-500/30"
                    : isPast
                      ? "text-teal-400/60 bg-teal-500/5"
                      : "text-text-muted/40 bg-bg-sunken"
                }`}
              >
                <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                  isActive ? "bg-teal-500/30 text-teal-200" : isPast ? "bg-teal-500/20 text-teal-400" : "bg-bg-sunken text-text-muted/30"
                }`}>
                  {isPast ? "\u2713" : i + 1}
                </span>
                {STEP_LABELS[s]}
              </button>
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <div className="flex-1 overflow-y-auto px-5 pb-5">
        {step === "create" && idea && (
          <DescribeStep idea={idea} onRefresh={refreshIdea} onNext={() => setStep("elaborate")} toast={toast} />
        )}
        {step === "elaborate" && idea && (
          <ElaborateStep idea={idea} onRefresh={refreshIdea} onNext={() => setStep("propose")} toast={toast} />
        )}
        {step === "propose" && idea && projectId && (
          <ProposeStep idea={idea} projectId={projectId} onRefresh={refreshIdea} toast={toast} />
        )}
        {step === "review" && idea && (
          <ReviewStep idea={idea} />
        )}
      </div>
    </div>
  );
}

/* ─── Describe Step ─────────────────────────────────────────── */

function DescribeStep({
  idea,
  onRefresh,
  onNext,
  toast,
}: {
  idea: Idea;
  onRefresh: () => Promise<void>;
  onNext: () => void;
  toast: ReturnType<typeof useToast>;
}) {
  const [title, setTitle] = useState(idea.title);
  const [content, setContent] = useState(idea.content ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.ideas.update(idea.id, { title, content: content || null } as Partial<Idea>);
      await onRefresh();
      toast.success("Idea saved");
    } catch {
      toast.error("Failed to save idea");
    } finally {
      setSaving(false);
    }
  }

  async function handleStartElaborationAI() {
    setSaving(true);
    try {
      // Save current edits first
      await api.ideas.update(idea.id, { title, content: content || null } as Partial<Idea>);
      await onRefresh();
      // Navigate to elaborate step — it will trigger AI there
      onNext();
    } catch {
      toast.error("Failed to save idea");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-[11px] text-text-muted/70 leading-relaxed">
        Describe your idea. The more detail you provide, the better Claude can elaborate and plan it.
      </p>
      <div>
        <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-1.5 block">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none"
        />
      </div>
      <div>
        <label className="text-[11px] font-medium uppercase tracking-wider text-text-muted mb-1.5 block">
          Description
        </label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={6}
          className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:border-teal-500/50 focus:outline-none resize-none"
          placeholder="Describe the idea in detail — what problem does it solve? What's the expected outcome? Any technical constraints?"
        />
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => void handleSave()} disabled={saving}>
          Save
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void handleStartElaborationAI()} disabled={saving || !title.trim()}>
          {saving ? "Saving..." : "Elaborate with AI \u2192"}
        </Button>
      </div>
    </div>
  );
}

/* ─── Elaborate Step ─────────────────────────────────────────── */

function ElaborateStep({
  idea,
  onRefresh,
  onNext,
  toast,
}: {
  idea: Idea;
  onRefresh: () => Promise<void>;
  onNext: () => void;
  toast: ReturnType<typeof useToast>;
}) {
  const [rounds, setRounds] = useState<ElaborationRound[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [loadingRounds, setLoadingRounds] = useState(true);
  const [elaborating, setElaborating] = useState(false);

  // Load existing elaboration rounds
  useEffect(() => {
    setLoadingRounds(true);
    api.ideas
      .getElaboration(idea.id)
      .then((data) => {
        setRounds(data.rounds ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingRounds(false));
  }, [idea.id]);

  async function handleElaborateAI() {
    setElaborating(true);
    try {
      const result = await api.ideas.elaborateAI(idea.id);
      setSummary(result.summary);
      await onRefresh();
      // Reload rounds
      const data = await api.ideas.getElaboration(idea.id);
      setRounds(data.rounds ?? []);
      toast.success("AI elaboration complete");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI elaboration failed");
    } finally {
      setElaborating(false);
    }
  }

  if (loadingRounds) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-bg-sunken animate-shimmer" />
        ))}
      </div>
    );
  }

  const answeredRounds = rounds.filter((r) => r.status === "answered" || r.status === "validated" || r.status === "resolved");
  const hasAnswers = answeredRounds.length > 0;

  return (
    <div className="space-y-4">
      {!hasAnswers ? (
        /* No elaboration yet — show AI button */
        <div className="flex flex-col items-center gap-4 py-6 text-center">
          <div className="rounded-full bg-teal-500/10 p-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-teal-400">
              <path d="M12 2L13.09 8.26L19 7L15.45 11.9L21 14L15.45 16.1L19 21L13.09 15.74L12 22L10.91 15.74L5 21L8.55 16.1L3 14L8.55 11.9L5 7L10.91 8.26L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium text-text-primary">Let Claude elaborate this idea</p>
            <p className="text-xs text-text-muted mt-1 leading-relaxed max-w-[240px]">
              Claude will analyze your description, generate targeted questions, answer them, and prepare a summary — automatically.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void handleElaborateAI()}
            disabled={elaborating}
          >
            {elaborating ? (
              <span className="flex items-center gap-2">
                <span className="inline-block h-3 w-3 rounded-full border-2 border-teal-400 border-t-transparent animate-spin" />
                Claude is thinking...
              </span>
            ) : (
              "Elaborate with Claude"
            )}
          </Button>
        </div>
      ) : (
        /* Show completed elaboration */
        <div className="space-y-4">
          {summary && (
            <div className="rounded-lg border border-teal-500/20 bg-teal-500/5 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-teal-400 mb-2">AI Summary</p>
              <p className="text-xs text-text-secondary leading-relaxed">{summary}</p>
            </div>
          )}

          {answeredRounds.map((round) => (
            <div key={round.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-text-muted">Elaboration round</span>
                <Badge variant="teal">{round.status}</Badge>
              </div>
              {round.questions.map((q) => (
                <div key={q.id} className="rounded-lg border border-border-default bg-bg-elevated/50 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-text-secondary">{q.text}</p>
                    <span className="shrink-0 text-[10px] text-text-muted/50 bg-bg-sunken px-1.5 py-0.5 rounded">{q.category}</span>
                  </div>
                  {q.answer && (
                    <div className="pt-1 border-t border-border-subtle">
                      {q.answer.selectedOption && (
                        <p className="text-[11px] text-teal-300">
                          Selected: <span className="font-medium">
                            {q.options?.find((o) => o.id === q.answer?.selectedOption)?.label ?? q.answer.selectedOption}
                          </span>
                        </p>
                      )}
                      {q.answer.customText && (
                        <p className="text-[11px] text-text-secondary leading-relaxed mt-0.5">{q.answer.customText}</p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}

          <div className="flex items-center gap-2 pt-2">
            <Button size="sm" variant="secondary" onClick={onNext}>
              Synthesize Proposal \u2192
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleElaborateAI()}
              disabled={elaborating}
            >
              {elaborating ? "Re-elaborating..." : "Re-elaborate"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Propose Step ───────────────────────────────────────────── */

function ProposeStep({
  idea,
  onRefresh,
  toast,
}: {
  idea: Idea;
  projectId: string;
  onRefresh: () => Promise<void>;
  toast: ReturnType<typeof useToast>;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [synthesizing, setSynthesizing] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.proposals
      .list({ ideaId: idea.id })
      .then(setProposals)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [idea.id]);

  async function handleSynthesize() {
    setSynthesizing(true);
    try {
      const result = await api.ideas.synthesize(idea.id);
      setProposals((prev) => [result.proposal, ...prev]);
      await onRefresh();
      toast.success("Proposal synthesized by Claude");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Synthesis failed");
    } finally {
      setSynthesizing(false);
    }
  }

  if (loading) {
    return <div className="h-20 rounded-lg bg-bg-sunken animate-shimmer" />;
  }

  if (proposals.length > 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.5 7L5.5 10L11.5 4" stroke="#34d399" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <span>Proposal ready for review</span>
        </div>
        {proposals.map((p) => (
          <div key={p.id} className="rounded-lg border border-border-default bg-bg-elevated/50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-text-primary">{p.title}</span>
              <Badge variant={p.status === "approved" ? "teal" : p.status === "rejected" ? "red" : "outline"}>{p.status}</Badge>
            </div>
            {p.description && (
              <p className="text-xs text-text-secondary leading-relaxed line-clamp-4">{p.description}</p>
            )}
            <Link
              href={`/projects/${idea.projectId}/proposals/${p.id}`}
              className="inline-flex items-center gap-1 text-[11px] text-teal-400 hover:text-teal-300 transition-colors"
            >
              Review &amp; approve
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5h6M5 2l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </Link>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <div className="rounded-full bg-teal-500/10 p-4">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-teal-400">
          <path d="M9 12h6M9 16h6M7 8h10M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
      <div>
        <p className="text-sm font-medium text-text-primary">Synthesize a proposal</p>
        <p className="text-xs text-text-muted mt-1 leading-relaxed max-w-[240px]">
          Claude will read the elaboration answers and write a formal implementation proposal with title, scope, and acceptance criteria.
        </p>
      </div>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => void handleSynthesize()}
        disabled={synthesizing}
      >
        {synthesizing ? (
          <span className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-full border-2 border-teal-400 border-t-transparent animate-spin" />
            Claude is writing...
          </span>
        ) : (
          "Synthesize with Claude"
        )}
      </Button>
    </div>
  );
}

/* ─── Review Step ────────────────────────────────────────────── */

function ReviewStep({ idea }: { idea: Idea }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border-default bg-bg-elevated/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant={idea.status === "completed" ? "teal" : "muted"}>
            {idea.status}
          </Badge>
        </div>
        <h4 className="text-sm font-medium text-text-primary">{idea.title}</h4>
        {idea.content && (
          <p className="mt-2 text-xs text-text-secondary leading-relaxed">{idea.content}</p>
        )}
      </div>
      <span className="text-xs text-text-muted/60">
        This idea has been {idea.status === "completed" ? "completed" : "closed"}.
      </span>
    </div>
  );
}
