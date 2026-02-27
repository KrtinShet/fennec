"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Badge, Button, Pill } from "@/components/ui";
import type { Idea, IdeaStatus, ElaborationRound, ElaborationQuestion, Proposal } from "@/lib/types";

/* ─── Step definitions ──────────────────────────────────────── */

const STEPS = ["create", "elaborate", "propose", "review"] as const;
type WizardStep = (typeof STEPS)[number];

const STEP_LABELS: Record<WizardStep, string> = {
  create: "Create",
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
      <div className="flex items-center justify-center py-12 text-sm text-cream-500">
        No idea selected
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-3 p-5 animate-fade-in">
        <div className="h-5 w-2/3 rounded bg-charcoal-50/20 animate-shimmer" />
        <div className="h-4 w-full rounded bg-charcoal-50/10 animate-shimmer" />
        <div className="h-32 w-full rounded bg-charcoal-50/10 animate-shimmer mt-2" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 p-5">
        <span className="text-xs text-fennec-red-400">{error}</span>
        <button onClick={() => setError(null)} className="text-[10px] text-cream-500 hover:text-cream-200">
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
        <h3 className="text-sm font-semibold text-cream-100 truncate">{idea?.title ?? "Idea"}</h3>
        {idea && (
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] text-cream-500 font-mono">#{idea.id.slice(0, 8)}</span>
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
                <div className={`h-px w-6 ${isPast ? "bg-teal-500/60" : "bg-charcoal-50/30"}`} />
              )}
              <button
                onClick={() => {
                  if (i <= stepIndex) setStep(s);
                }}
                disabled={i > stepIndex}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? "bg-teal-500/20 text-teal-300 border border-teal-500/30"
                    : isPast
                      ? "text-teal-400/60 bg-teal-500/5"
                      : "text-cream-500/40 bg-charcoal-50/10"
                }`}
              >
                <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${
                  isActive ? "bg-teal-500/30 text-teal-200" : isPast ? "bg-teal-500/20 text-teal-400" : "bg-charcoal-50/20 text-cream-500/30"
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
          <CreateStep idea={idea} onRefresh={refreshIdea} />
        )}
        {step === "elaborate" && idea && (
          <ElaborateStep idea={idea} onRefresh={refreshIdea} onNext={() => setStep("propose")} />
        )}
        {step === "propose" && idea && projectId && (
          <ProposeStep idea={idea} projectId={projectId} onRefresh={refreshIdea} />
        )}
        {step === "review" && idea && (
          <ReviewStep idea={idea} />
        )}
      </div>
    </div>
  );
}

/* ─── Create Step ───────────────────────────────────────────── */

function CreateStep({ idea, onRefresh }: { idea: Idea; onRefresh: () => Promise<void> }) {
  const [title, setTitle] = useState(idea.title);
  const [content, setContent] = useState(idea.content ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.ideas.update(idea.id, { title, content: content || null } as Partial<Idea>);
      await onRefresh();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  async function handleStartElaboration() {
    setSaving(true);
    try {
      // Save first
      await api.ideas.update(idea.id, { title, content: content || null } as Partial<Idea>);
      // Start a standard elaboration round with default questions
      await api.ideas.elaborate(idea.id, {
        depth: "standard",
        questions: [
          {
            text: "What is the primary goal of this feature?",
            category: "functional",
            options: [
              { id: "new_capability", label: "New capability" },
              { id: "improvement", label: "Improvement to existing" },
              { id: "bug_fix", label: "Bug fix" },
            ],
          },
          {
            text: "What is the expected scope?",
            category: "scope",
            options: [
              { id: "small", label: "Small (1-2 files)" },
              { id: "medium", label: "Medium (3-5 files)" },
              { id: "large", label: "Large (6+ files)" },
            ],
          },
          {
            text: "Who is the target user?",
            category: "user_scenario",
            options: [
              { id: "developer", label: "Developer" },
              { id: "operator", label: "Operator/Admin" },
              { id: "end_user", label: "End user" },
            ],
          },
        ],
      });
      await onRefresh();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="text-[11px] font-medium uppercase tracking-wider text-cream-500 mb-1.5 block">
          Title
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/50 focus:border-teal-500/50 focus:outline-none"
        />
      </div>
      <div>
        <label className="text-[11px] font-medium uppercase tracking-wider text-cream-500 mb-1.5 block">
          Description
        </label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={5}
          className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/50 focus:border-teal-500/50 focus:outline-none resize-none"
          placeholder="Describe the idea in detail..."
        />
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => void handleSave()} disabled={saving}>
          Save
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void handleStartElaboration()} disabled={saving}>
          {saving ? "Starting..." : "Start Elaboration"}
        </Button>
      </div>
    </div>
  );
}

/* ─── Elaborate Step ────────────────────────────────────────── */

function ElaborateStep({
  idea,
  onRefresh,
  onNext,
}: {
  idea: Idea;
  onRefresh: () => Promise<void>;
  onNext: () => void;
}) {
  const [rounds, setRounds] = useState<ElaborationRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answers, setAnswers] = useState<Record<string, { selectedOption?: string; customText?: string }>>({});

  useEffect(() => {
    setLoading(true);
    api.ideas
      .getElaboration(idea.id)
      .then((data) => {
        setRounds(data.rounds ?? []);
        // Pre-populate answers from already-answered questions
        const existing: Record<string, { selectedOption?: string; customText?: string }> = {};
        for (const round of data.rounds ?? []) {
          for (const q of round.questions) {
            if (q.answer) {
              existing[q.id] = {
                selectedOption: q.answer.selectedOption ?? undefined,
                customText: q.answer.customText ?? undefined,
              };
            }
          }
        }
        setAnswers(existing);
      })
      .catch(() => {
        // no elaboration data yet
      })
      .finally(() => setLoading(false));
  }, [idea.id]);

  function selectOption(questionId: string, optionId: string) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], selectedOption: optionId },
    }));
  }

  function setCustomText(questionId: string, text: string) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], customText: text },
    }));
  }

  async function handleSubmitAnswers(round: ElaborationRound) {
    setSubmitting(true);
    try {
      const answerPayload = round.questions.map((q) => ({
        questionId: q.id,
        selectedOption: answers[q.id]?.selectedOption ?? null,
        customText: answers[q.id]?.customText ?? null,
      }));
      await api.ideas.answerElaboration(idea.id, round.id, answerPayload);
      await onRefresh();
      // Reload rounds
      const data = await api.ideas.getElaboration(idea.id);
      setRounds(data.rounds ?? []);
    } catch {
      // ignore
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3 animate-fade-in">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-charcoal-50/10 animate-shimmer" />
        ))}
      </div>
    );
  }

  if (rounds.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-8">
        <span className="text-sm text-cream-500">No elaboration rounds yet</span>
        <span className="text-xs text-cream-500/60">Go back to the Create step to start elaboration</span>
      </div>
    );
  }

  const activeRound = rounds.find((r) => r.status === "active") ?? rounds[rounds.length - 1];
  const allAnswered = activeRound
    ? activeRound.questions.every((q) => !q.required || answers[q.id]?.selectedOption)
    : false;

  return (
    <div className="space-y-4">
      {/* Round info */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-cream-500">
          Round {rounds.indexOf(activeRound!) + 1} of {rounds.length}
        </span>
        <Badge variant="outline">{activeRound?.status ?? "unknown"}</Badge>
      </div>

      {/* Questions */}
      {activeRound?.questions.map((q: ElaborationQuestion) => (
        <QuestionCard
          key={q.id}
          question={q}
          selectedOption={answers[q.id]?.selectedOption}
          customText={answers[q.id]?.customText ?? ""}
          onSelectOption={(optionId) => selectOption(q.id, optionId)}
          onCustomText={(text) => setCustomText(q.id, text)}
          disabled={activeRound.status !== "active"}
        />
      ))}

      {/* Actions */}
      {activeRound?.status === "active" && (
        <div className="flex items-center gap-2 pt-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void handleSubmitAnswers(activeRound)}
            disabled={submitting || !allAnswered}
          >
            {submitting ? "Submitting..." : "Submit Answers"}
          </Button>
        </div>
      )}

      {activeRound?.status !== "active" && (
        <div className="flex items-center gap-2 pt-2">
          <Button size="sm" variant="secondary" onClick={onNext}>
            Continue to Propose
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─── Question Card ─────────────────────────────────────────── */

function QuestionCard({
  question,
  selectedOption,
  customText,
  onSelectOption,
  onCustomText,
  disabled,
}: {
  question: ElaborationQuestion;
  selectedOption?: string;
  customText: string;
  onSelectOption: (id: string) => void;
  onCustomText: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="rounded-lg border border-charcoal-50/20 bg-charcoal-200/50 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-cream-200">{question.text}</p>
        <Badge variant="muted">{question.category}</Badge>
      </div>

      {/* Option pills */}
      {question.options && question.options.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {question.options.map((opt) => (
            <Pill
              key={opt.id}
              active={selectedOption === opt.id}
              onClick={() => {
                if (!disabled) onSelectOption(opt.id);
              }}
            >
              {opt.label}
            </Pill>
          ))}
        </div>
      )}

      {/* Free text */}
      <textarea
        value={customText}
        onChange={(e) => onCustomText(e.target.value)}
        placeholder="Additional notes (optional)..."
        rows={2}
        disabled={disabled}
        className="w-full rounded-lg border border-charcoal-50/20 bg-charcoal-300/50 px-3 py-1.5 text-xs text-cream-300 placeholder:text-cream-500/40 focus:border-teal-500/40 focus:outline-none resize-none disabled:opacity-50"
      />
    </div>
  );
}

/* ─── Propose Step ──────────────────────────────────────────── */

function ProposeStep({
  idea,
  projectId,
  onRefresh,
}: {
  idea: Idea;
  projectId: string;
  onRefresh: () => Promise<void>;
}) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState(`Proposal for: ${idea.title}`);
  const [description, setDescription] = useState("");

  useEffect(() => {
    setLoading(true);
    api.proposals
      .list({ ideaId: idea.id })
      .then(setProposals)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [idea.id]);

  async function handleCreate() {
    setCreating(true);
    try {
      const proposal = await api.proposals.create({
        projectId,
        title,
        ideaId: idea.id,
        description: description || undefined,
      });
      setProposals((prev) => [proposal, ...prev]);
      await onRefresh();
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return <div className="h-20 rounded-lg bg-charcoal-50/10 animate-shimmer" />;
  }

  return (
    <div className="space-y-4">
      {proposals.length > 0 ? (
        <div className="space-y-2">
          <span className="text-xs text-cream-500">Linked proposals</span>
          {proposals.map((p) => (
            <div key={p.id} className="rounded-lg border border-charcoal-50/20 bg-charcoal-200/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-cream-200 truncate">{p.title}</span>
                <Badge variant="outline">{p.status}</Badge>
              </div>
              {p.description && (
                <p className="mt-1 text-xs text-cream-500 line-clamp-2">{p.description}</p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <span className="text-xs text-cream-500">Create a proposal for this idea</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 focus:border-teal-500/50 focus:outline-none"
            placeholder="Proposal title..."
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-100 placeholder:text-cream-500/50 focus:border-teal-500/50 focus:outline-none resize-none"
            placeholder="Proposal description..."
          />
          <Button size="sm" variant="secondary" onClick={() => void handleCreate()} disabled={creating || !title.trim()}>
            {creating ? "Creating..." : "Create Proposal"}
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─── Review Step ───────────────────────────────────────────── */

function ReviewStep({ idea }: { idea: Idea }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-charcoal-50/20 bg-charcoal-200/50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant={idea.status === "completed" ? "teal" : "muted"}>
            {idea.status}
          </Badge>
        </div>
        <h4 className="text-sm font-medium text-cream-200">{idea.title}</h4>
        {idea.content && (
          <p className="mt-2 text-xs text-cream-400 leading-relaxed">{idea.content}</p>
        )}
      </div>
      <span className="text-xs text-cream-500/60">
        This idea has been {idea.status === "completed" ? "completed" : "closed"}.
      </span>
    </div>
  );
}
