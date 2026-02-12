"use client";

import {
  Sparkles,
  GitBranch,
  Zap,
  ChevronRight,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { FlowStep, StepType } from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const STEP_STYLES: Record<StepType, { bg: string; border: string; text: string; borderTop: string }> = {
  action: {
    bg: "bg-blue-500/15",
    border: "border-blue-500/30",
    text: "text-blue-300",
    borderTop: "border-t-blue-500",
  },
  condition: {
    bg: "bg-amber-500/15",
    border: "border-amber-500/30",
    text: "text-amber-300",
    borderTop: "border-t-amber-500",
  },
  ai_step: {
    bg: "bg-purple-500/15",
    border: "border-purple-500/30",
    text: "text-purple-300",
    borderTop: "border-t-purple-500",
  },
};

const STEP_ICONS: Record<StepType, typeof Sparkles> = {
  ai_step: Sparkles,
  condition: GitBranch,
  action: Zap,
};

const STEP_TYPE_LABELS: Record<StepType, string> = {
  action: "Action",
  condition: "Condition",
  ai_step: "AI Step",
};

// ─── Small Pipeline (pill chain) ─────────────────────────────────────────────

function PipelineSmall({ steps }: { steps: FlowStep[] }) {
  const sorted = [...steps].sort((a, b) => a.order - b.order);

  return (
    <div className="flex items-center gap-0 overflow-x-auto py-1 scrollbar-none">
      {sorted.map((step, i) => {
        const style = STEP_STYLES[step.type];
        const Icon = STEP_ICONS[step.type];
        return (
          <div key={step.id} className="flex items-center shrink-0">
            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
                style.bg,
                style.border,
                style.text
              )}
            >
              <Icon className="h-3 w-3 shrink-0" />
              {step.label}
            </div>
            {i < sorted.length - 1 && (
              <div className="flex items-center mx-1">
                <div className="h-px w-4 bg-border" />
                <ChevronRight className="h-3 w-3 -ml-1 text-muted-foreground/40" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Large Pipeline (node cards) ─────────────────────────────────────────────

function PipelineNodeCard({
  step,
  isSelected,
  onClick,
}: {
  step: FlowStep;
  isSelected: boolean;
  onClick?: () => void;
}) {
  const style = STEP_STYLES[step.type];
  const Icon = STEP_ICONS[step.type];

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex items-center gap-2.5 rounded-lg border border-border/30 bg-card/60 px-3.5 py-2.5 min-w-[130px] max-w-[160px] transition-all duration-150 border-t-2 text-left",
        style.borderTop,
        isSelected
          ? "bg-card ring-1 ring-border/50"
          : "hover:bg-card/80 hover:border-border/40"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", style.text)} />
      <div className="min-w-0">
        <span className="text-xs font-medium text-foreground/90 leading-tight block truncate">
          {step.label}
        </span>
        <span className="text-[10px] text-muted-foreground/50 capitalize leading-tight">
          {STEP_TYPE_LABELS[step.type]}
        </span>
      </div>
    </button>
  );
}

function PipelineConnector() {
  return (
    <div className="flex items-center shrink-0 mx-1">
      <div className="h-px w-6 bg-border/30" />
      <svg
        width="6"
        height="10"
        viewBox="0 0 6 10"
        className="text-border/40 -ml-px shrink-0"
      >
        <path
          d="M1 1 L4.5 5 L1 9"
          stroke="currentColor"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function PipelineLarge({
  steps,
  selectedStepId,
  onSelectStep,
}: {
  steps: FlowStep[];
  selectedStepId?: string;
  onSelectStep?: (id: string) => void;
}) {
  const sorted = [...steps].sort((a, b) => a.order - b.order);

  return (
    <div className="rounded-lg border border-border/20 bg-card/30">
      <div className="flex items-center gap-1.5 px-4 pt-3 pb-2">
        <Activity className="h-3 w-3 text-muted-foreground/40" />
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
          Pipeline
        </span>
        <span className="text-[10px] text-muted-foreground/30">
          {sorted.length} steps
        </span>
      </div>
      <div className="flex items-center overflow-x-auto px-4 pb-4 pt-1 scrollbar-none">
        {sorted.map((step, i) => (
          <div key={step.id} className="flex items-center shrink-0">
            <PipelineNodeCard
              step={step}
              isSelected={step.id === selectedStepId}
              onClick={() => onSelectStep?.(step.id)}
            />
            {i < sorted.length - 1 && <PipelineConnector />}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Exported Component ──────────────────────────────────────────────────────

interface PipelineViewProps {
  steps: FlowStep[];
  selectedStepId?: string;
  onSelectStep?: (id: string) => void;
  size?: "sm" | "lg";
}

export function PipelineView({
  steps,
  selectedStepId,
  onSelectStep,
  size = "sm",
}: PipelineViewProps) {
  if (size === "sm") {
    return <PipelineSmall steps={steps} />;
  }

  return (
    <PipelineLarge
      steps={steps}
      selectedStepId={selectedStepId}
      onSelectStep={onSelectStep}
    />
  );
}
