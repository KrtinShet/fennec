import { useState, useEffect, useCallback } from "react";
import { api } from "../../lib/api.js";
import type { ElaborationRound, ElaborationQuestion } from "../../lib/types.js";
import { Card, Button, Badge } from "../ui/index.js";

/* ─── Props ──────────────────────────────────────────────── */

interface ElaborationStepProps {
  ideaId: string;
  onComplete: () => void;
}

/* ─── ElaborationStep ────────────────────────────────────── */

export function ElaborationStep({ ideaId, onComplete }: ElaborationStepProps) {
  const [rounds, setRounds] = useState<ElaborationRound[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [customTexts, setCustomTexts] = useState<Record<string, string>>({});

  const fetchElaboration = useCallback(async () => {
    try {
      const data = await api.ideas.getElaboration(ideaId);
      setRounds(data.rounds ?? []);
    } catch {
      // no elaboration data yet
      setRounds([]);
    } finally {
      setLoading(false);
    }
  }, [ideaId]);

  useEffect(() => {
    void fetchElaboration();
  }, [fetchElaboration]);

  async function handleStart() {
    setStarting(true);
    try {
      await api.ideas.elaborate(ideaId, { depth: "standard", questions: [] });
      await fetchElaboration();
    } finally {
      setStarting(false);
    }
  }

  // Find active round with unanswered questions
  const activeRound = rounds.find((r) => r.status === "active");
  const unanswered = activeRound?.questions.filter((q) => !q.answer) ?? [];
  const allAnswered = activeRound ? unanswered.length === 0 : false;

  async function handleSubmit() {
    if (!activeRound) return;
    setSubmitting(true);
    try {
      const answers = activeRound.questions
        .filter((q) => selections[q.id] || customTexts[q.id])
        .map((q) => ({
          questionId: q.id,
          selectedOption: selections[q.id] ?? null,
          customText: customTexts[q.id] ?? null,
        }));
      await api.ideas.answerElaboration(ideaId, activeRound.id, answers);
      setSelections({});
      setCustomTexts({});
      await fetchElaboration();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-xs text-cream-500/40">Loading elaboration...</p>
      </div>
    );
  }

  // No rounds — offer to start
  if (rounds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <p className="text-sm text-cream-400">
          Elaborate on this idea to clarify requirements before creating a proposal.
        </p>
        <Button variant="secondary" onClick={() => void handleStart()} disabled={starting}>
          {starting ? "Starting..." : "Start Elaboration"}
        </Button>
      </div>
    );
  }

  // All questions answered — continue
  if (allAnswered && activeRound) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/20">
          <svg className="h-5 w-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm text-cream-300">Elaboration complete</p>
        <Button variant="secondary" onClick={onComplete}>
          Continue to Proposal
        </Button>
      </div>
    );
  }

  // No active round but rounds exist (all resolved)
  if (!activeRound) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-16">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/20">
          <svg className="h-5 w-5 text-teal-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="text-sm text-cream-300">All elaboration rounds complete</p>
        <Button variant="secondary" onClick={onComplete}>
          Continue to Proposal
        </Button>
      </div>
    );
  }

  // Show questions
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <p className="text-xs text-cream-500">
        Answer the following questions to refine this idea ({unanswered.length} remaining)
      </p>

      {activeRound.questions.map((q: ElaborationQuestion) => (
        <QuestionCard
          key={q.id}
          question={q}
          selectedOption={selections[q.id] ?? q.answer?.selectedOption ?? ""}
          customText={customTexts[q.id] ?? q.answer?.customText ?? ""}
          onSelectOption={(opt) => setSelections((s) => ({ ...s, [q.id]: opt }))}
          onCustomText={(text) => setCustomTexts((s) => ({ ...s, [q.id]: text }))}
          disabled={!!q.answer}
        />
      ))}

      <div className="flex justify-end pt-2">
        <Button
          variant="secondary"
          onClick={() => void handleSubmit()}
          disabled={submitting || unanswered.length === 0}
        >
          {submitting ? "Submitting..." : "Submit Answers"}
        </Button>
      </div>
    </div>
  );
}

/* ─── QuestionCard ───────────────────────────────────────── */

interface QuestionCardProps {
  question: ElaborationQuestion;
  selectedOption: string;
  customText: string;
  onSelectOption: (opt: string) => void;
  onCustomText: (text: string) => void;
  disabled: boolean;
}

function QuestionCard({ question, selectedOption, customText, onSelectOption, onCustomText, disabled }: QuestionCardProps) {
  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3">
        {/* Question text + category */}
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-cream-200">{question.text}</p>
          <Badge variant="muted" size="sm">{question.category}</Badge>
        </div>

        {/* Options */}
        {question.options && question.options.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {question.options.map((opt) => {
              const isSelected = selectedOption === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => !disabled && onSelectOption(opt.id)}
                  disabled={disabled}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    isSelected
                      ? "bg-teal-500 text-charcoal-300"
                      : "bg-charcoal-200 text-cream-400 hover:bg-charcoal-100 hover:text-cream-300"
                  } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Custom text */}
        <input
          type="text"
          value={customText}
          onChange={(e) => onCustomText(e.target.value)}
          disabled={disabled}
          placeholder="Additional notes (optional)"
          className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-xs text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors disabled:opacity-50"
        />
      </div>
    </Card>
  );
}
