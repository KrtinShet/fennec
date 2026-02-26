/* ─── Props ──────────────────────────────────────────────── */

interface WizardProgressBarProps {
  steps: string[];
  currentStep: number; // 0-indexed
}

/* ─── WizardProgressBar ──────────────────────────────────── */

export function WizardProgressBar({ steps, currentStep }: WizardProgressBarProps) {
  return (
    <div className="flex items-center gap-0 px-4 py-4">
      {steps.map((step, i) => {
        const isCompleted = i < currentStep;
        const isCurrent = i === currentStep;
        const isFuture = i > currentStep;

        return (
          <div key={i} className="flex items-center">
            {/* Connector line (before, except first) */}
            {i > 0 && (
              <div
                className={`h-px w-8 transition-colors ${
                  isCompleted ? "bg-teal-500" : "bg-charcoal-50/30"
                }`}
              />
            )}

            {/* Step */}
            <div className="flex items-center gap-2">
              {/* Dot */}
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-all ${
                  isCompleted
                    ? "bg-teal-500 text-white"
                    : isCurrent
                      ? "bg-teal-500/20 text-teal-300 ring-2 ring-teal-500/40 h-6 w-6"
                      : "bg-charcoal-50/30 text-cream-500/50"
                }`}
              >
                {isCompleted ? "\u2713" : i + 1}
              </span>

              {/* Label */}
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  isCurrent
                    ? "text-cream-100"
                    : isFuture
                      ? "text-cream-500/40"
                      : "text-cream-400"
                }`}
              >
                {step}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
