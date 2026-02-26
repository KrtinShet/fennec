import { useState, useEffect } from "react";
import { api } from "../../lib/api.js";
import type { Idea } from "../../lib/types.js";
import { SlidePanel, Button } from "../ui/index.js";
import { WizardProgressBar } from "../idea/WizardProgressBar.js";
import { ElaborationStep } from "../idea/ElaborationStep.js";
import { ProposalStep } from "../idea/ProposalStep.js";
import { ReviewStep } from "../idea/ReviewStep.js";

/* ─── Props ──────────────────────────────────────────────── */

interface IdeaWizardPanelProps {
  ideaId?: string;       // undefined = create new
  projectId: string;
  onClose: () => void;
}

/* ─── Step detection from idea status ────────────────────── */

function detectStep(idea: Idea | null): number {
  if (!idea) return 0;
  switch (idea.status) {
    case "open":
      return 1;
    case "elaborating":
      return 1;
    case "proposal_created":
      return 2;
    case "completed":
      return 3;
    default:
      return 0;
  }
}

const STEPS = ["Create", "Elaborate", "Propose", "Review"];

/* ─── IdeaWizardPanel ────────────────────────────────────── */

export function IdeaWizardPanel({ ideaId, projectId, onClose }: IdeaWizardPanelProps) {
  const [step, setStep] = useState(ideaId ? -1 : 0); // -1 = loading
  const [currentIdeaId, setCurrentIdeaId] = useState(ideaId);

  // Fetch idea and auto-detect step
  useEffect(() => {
    if (!currentIdeaId) {
      setStep(0);
      return;
    }
    api.ideas.get(currentIdeaId).then((fetched) => {
      setStep(detectStep(fetched));
    }).catch(() => {
      setStep(0);
    });
  }, [currentIdeaId]);

  if (step === -1) {
    return (
      <SlidePanel open={true} onClose={onClose} title="Idea Wizard" width="w-[560px]">
        <div className="flex items-center justify-center py-20">
          <p className="text-xs text-cream-500/40">Loading...</p>
        </div>
      </SlidePanel>
    );
  }

  return (
    <SlidePanel open={true} onClose={onClose} title="Idea Wizard" width="w-[560px]">
      <WizardProgressBar steps={STEPS} currentStep={step} />

      {step === 0 && (
        <CreateStep
          projectId={projectId}
          onCreated={(newIdea) => {
            setCurrentIdeaId(newIdea.id);
            setStep(1);
          }}
        />
      )}

      {step === 1 && currentIdeaId && (
        <ElaborationStep
          ideaId={currentIdeaId}
          onComplete={() => setStep(2)}
        />
      )}

      {step === 2 && currentIdeaId && (
        <ProposalStep
          ideaId={currentIdeaId}
          projectId={projectId}
          onComplete={() => setStep(3)}
        />
      )}

      {step === 3 && currentIdeaId && (
        <ReviewStep
          ideaId={currentIdeaId}
          onComplete={onClose}
        />
      )}
    </SlidePanel>
  );
}

/* ─── CreateStep (inline) ────────────────────────────────── */

interface CreateStepProps {
  projectId: string;
  onCreated: (idea: Idea) => void;
}

function CreateStep({ projectId, onCreated }: CreateStepProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate() {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const idea = await api.ideas.create({
        projectId,
        title: title.trim(),
        content: content.trim() || undefined,
      });
      onCreated(idea);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <p className="text-xs text-cream-500">Describe your idea. It will go through elaboration and review.</p>

      <label className="text-xs font-medium text-cream-400">Title</label>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What's the idea?"
        autoFocus
        className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors"
      />

      <label className="text-xs font-medium text-cream-400">Description</label>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={5}
        placeholder="Describe the idea in more detail..."
        className="rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/40 outline-none focus:border-teal-500/40 transition-colors resize-none"
      />

      <div className="flex justify-end pt-2">
        <Button variant="secondary" onClick={() => void handleCreate()} disabled={saving || !title.trim()}>
          {saving ? "Creating..." : "Create Idea"}
        </Button>
      </div>
    </div>
  );
}
