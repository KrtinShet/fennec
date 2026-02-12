"use client";

import { useState } from "react";
import {
  Sparkles,
  GitBranch,
  Zap,
  CheckCircle2,
  XCircle,
  MinusCircle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { StepResult, FlowStep, StepType } from "@/types/flow";

// ─── Constants ───────────────────────────────────────────────────────────────

const STEP_ICONS: Record<StepType, typeof Sparkles> = {
  ai_step: Sparkles,
  condition: GitBranch,
  action: Zap,
};

const STEP_COLORS: Record<StepType, string> = {
  action: "text-blue-400",
  condition: "text-amber-400",
  ai_step: "text-purple-400",
};

const STATUS_CONFIG = {
  success: {
    icon: CheckCircle2,
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    label: "Success",
  },
  failed: {
    icon: XCircle,
    text: "text-red-400",
    bg: "bg-red-500/10",
    label: "Failed",
  },
  skipped: {
    icon: MinusCircle,
    text: "text-zinc-400",
    bg: "bg-zinc-500/10",
    label: "Skipped",
  },
} as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.floor((ms % 60_000) / 1000);
  return `${mins}m ${secs}s`;
}

function formatOutput(output: unknown): string {
  if (output === null || output === undefined) return "No output";
  if (typeof output === "string") return output;
  return JSON.stringify(output, null, 2);
}

// ─── Step Result Component ───────────────────────────────────────────────────

interface StepResultProps {
  result: StepResult;
  step: FlowStep;
}

export function StepResultCard({ result, step }: StepResultProps) {
  const [expanded, setExpanded] = useState(false);

  const StepIcon = STEP_ICONS[step.type];
  const stepColor = STEP_COLORS[step.type];
  const status = STATUS_CONFIG[result.status];
  const StatusIcon = status.icon;

  const hasOutput =
    result.output !== null &&
    result.output !== undefined &&
    result.output !== "";

  return (
    <div className="rounded-lg border border-border/20 bg-card/30 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => hasOutput && setExpanded(!expanded)}
        className={cn(
          "flex items-center gap-3 w-full px-4 py-3 text-left transition-colors",
          hasOutput && "hover:bg-muted/5 cursor-pointer",
        )}
      >
        {/* Step type icon */}
        <StepIcon className={cn("h-3.5 w-3.5 shrink-0", stepColor)} />

        {/* Step name */}
        <span className="text-xs font-medium text-foreground/90 truncate">
          {step.label}
        </span>

        {/* Status badge */}
        <div
          className={cn(
            "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ml-auto shrink-0",
            status.bg,
            status.text,
          )}
        >
          <StatusIcon className="h-2.5 w-2.5" />
          {status.label}
        </div>

        {/* Duration */}
        <span className="text-[11px] font-mono text-muted-foreground/45 shrink-0">
          {formatDuration(result.duration_ms)}
        </span>

        {/* Expand toggle */}
        {hasOutput && (
          <div className="shrink-0 text-muted-foreground/30">
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </div>
        )}
      </button>

      {/* Expandable output */}
      {expanded && hasOutput && (
        <div className="border-t border-border/10 px-4 py-3 bg-muted/[0.03]">
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/40">
              Output
            </span>
          </div>
          <pre className="text-[11px] font-mono text-muted-foreground/60 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto scrollbar-none">
            {formatOutput(result.output)}
          </pre>
        </div>
      )}
    </div>
  );
}
