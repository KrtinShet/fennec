"use client";

import { useState, useCallback } from "react";
import {
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  X,
  Building2,
  Github,
  FolderKanban,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useGetOnboardingStatus,
  useCompleteOnboardingStep,
  useSkipOnboardingStep,
  useDismissOnboarding,
} from "@/api/onboarding";

// ─── Step definitions ─────────────────────────────────────────────────────────

const STEPS = [
  {
    id: "create_workspace",
    title: "Create a Workspace",
    description:
      "Workspaces isolate your projects, teams, and costs. Give yours a name to get started.",
    icon: Building2,
  },
  {
    id: "connect_github",
    title: "Connect GitHub",
    description:
      "Install the Fennec GitHub App to enable repository access for your AI agents.",
    icon: Github,
  },
  {
    id: "create_project",
    title: "Create a Project",
    description:
      "Projects group related work. Link a repository so agents can read and write code.",
    icon: FolderKanban,
  },
  {
    id: "create_thread",
    title: "Start Your First Thread",
    description:
      "Threads are conversations that become code. Describe what you want to build and let Fennec handle the rest.",
    icon: MessageSquare,
  },
] as const;

// ─── Component ────────────────────────────────────────────────────────────────

export function OnboardingWizard() {
  const { onboarding, onboardingLoading } = useGetOnboardingStatus();
  const completeStep = useCompleteOnboardingStep();
  const skipStep = useSkipOnboardingStep();
  const dismiss = useDismissOnboarding();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const handleDismiss = useCallback(() => {
    dismiss.mutate();
  }, [dismiss]);

  const handleSkip = useCallback(() => {
    const step = STEPS[currentStepIndex];
    if (step) {
      skipStep.mutate(step.id);
      if (currentStepIndex < STEPS.length - 1) {
        setCurrentStepIndex((i) => i + 1);
      }
    }
  }, [currentStepIndex, skipStep]);

  const handleComplete = useCallback(() => {
    const step = STEPS[currentStepIndex];
    if (step) {
      completeStep.mutate(step.id);
      if (currentStepIndex < STEPS.length - 1) {
        setCurrentStepIndex((i) => i + 1);
      }
    }
  }, [currentStepIndex, completeStep]);

  if (onboardingLoading) return null;
  if (!onboarding) return null;
  if (onboarding.dismissed) return null;
  if (onboarding.completedAt) return null;

  const completedSteps = new Set(onboarding.completedSteps);
  const skippedSteps = new Set(onboarding.skippedSteps);
  const completedCount = completedSteps.size;
  const currentStep = STEPS[currentStepIndex];
  if (!currentStep) return null;

  const CurrentIcon = currentStep.icon;
  const isCurrentComplete = completedSteps.has(currentStep.id);
  const isCurrentSkipped = skippedSteps.has(currentStep.id);
  const progressPercent = Math.round((completedCount / STEPS.length) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg rounded-xl border border-border/50 bg-card p-8 shadow-2xl animate-slide-up">
        {/* Dismiss button */}
        <button
          onClick={handleDismiss}
          className="absolute right-4 top-4 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted/50 transition-colors"
          aria-label="Dismiss onboarding"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Progress indicator */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center gap-2">
            {STEPS.map((step, i) => {
              const done = completedSteps.has(step.id);
              const skipped = skippedSteps.has(step.id);
              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStepIndex(i)}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-all",
                    i === currentStepIndex
                      ? "bg-[var(--fennec-orange)] text-white"
                      : done
                        ? "bg-[var(--fennec-green)]/20 text-[var(--fennec-green)]"
                        : skipped
                          ? "bg-muted text-muted-foreground line-through"
                          : "bg-muted/50 text-muted-foreground/60",
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <span>{i + 1}</span>
                  )}
                </button>
              );
            })}
            <div className="ml-auto text-xs text-muted-foreground">
              {completedCount}/{STEPS.length} complete
            </div>
          </div>
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[var(--fennec-orange)] transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Current step */}
        <div className="mb-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--fennec-orange)]/10">
              <CurrentIcon className="h-5 w-5 text-[var(--fennec-orange)]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                {currentStep.title}
              </h2>
              <p className="text-sm text-muted-foreground">
                Step {currentStepIndex + 1} of {STEPS.length}
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {currentStep.description}
          </p>

          {(isCurrentComplete || isCurrentSkipped) && (
            <div className="rounded-md bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {isCurrentComplete
                ? "This step is already completed."
                : "This step was skipped."}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setCurrentStepIndex((i) => Math.max(0, i - 1))}
            disabled={currentStepIndex === 0}
            className="flex items-center gap-1 rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          <div className="flex items-center gap-2">
            {!isCurrentComplete && !isCurrentSkipped && (
              <button
                onClick={handleSkip}
                className="rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              >
                Skip
              </button>
            )}
            <button
              onClick={
                isCurrentComplete || isCurrentSkipped
                  ? () =>
                      setCurrentStepIndex((i) =>
                        Math.min(STEPS.length - 1, i + 1),
                      )
                  : handleComplete
              }
              className="flex items-center gap-1 rounded-md bg-[var(--fennec-orange)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--fennec-orange)]/90 transition-colors"
            >
              {isCurrentComplete || isCurrentSkipped ? (
                <>
                  Next
                  <ChevronRight className="h-4 w-4" />
                </>
              ) : currentStepIndex === STEPS.length - 1 ? (
                "Complete"
              ) : (
                <>
                  Done
                  <ChevronRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
