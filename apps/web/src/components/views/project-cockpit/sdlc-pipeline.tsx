"use client";

import type { Idea, Proposal, Task } from "@/lib/types";

interface Stage {
  key: string;
  label: string;
}

const STAGES: Stage[] = [
  { key: "ideas", label: "Ideas" },
  { key: "elaborating", label: "Elaborating" },
  { key: "proposals", label: "Proposals" },
  { key: "open", label: "Open" },
  { key: "assigned", label: "Assigned" },
  { key: "in_progress", label: "In Progress" },
  { key: "review", label: "Review" },
  { key: "done", label: "Done" },
];

interface SDLCPipelineProps {
  ideas: Idea[];
  proposals: Proposal[];
  tasks: Task[];
  onStageClick: (stage: string) => void;
}

function computeCount(
  stage: string,
  ideas: Idea[],
  proposals: Proposal[],
  tasks: Task[],
): number {
  switch (stage) {
    case "ideas":
      return ideas.filter((i) => i.status === "open").length;
    case "elaborating":
      return ideas.filter((i) => i.status === "elaborating").length;
    case "proposals":
      return proposals.filter((p) => p.status === "draft" || p.status === "pending").length;
    default:
      return tasks.filter((t) => t.status === stage).length;
  }
}

function Arrow() {
  return (
    <svg width="20" height="12" viewBox="0 0 20 12" className="shrink-0 text-border-default">
      <line x1="0" y1="6" x2="14" y2="6" stroke="currentColor" strokeWidth="1.5" />
      <polyline points="12,2 17,6 12,10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SDLCPipeline({ ideas, proposals, tasks, onStageClick }: SDLCPipelineProps) {
  const total = ideas.length + proposals.length + tasks.length;

  return (
    <div className="flex items-center gap-0 overflow-x-auto py-2">
      {STAGES.map((stage, i) => {
        const count = computeCount(stage.key, ideas, proposals, tasks);
        const isActive = count > 0 && stage.key !== "done";
        const isMuted = count === 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;

        return (
          <div key={stage.key} className="flex items-center shrink-0">
            {i > 0 && <Arrow />}

            <button
              onClick={() => { if (count > 0) onStageClick(stage.key); }}
              className={`
                flex flex-col items-center gap-1 rounded-lg border px-4 py-2.5
                transition-all duration-200 relative
                ${isMuted
                  ? "border-border-subtle bg-transparent cursor-default"
                  : "border-border-default bg-bg-surface/60 hover:bg-bg-elevated hover:border-border-default cursor-pointer"
                }
                ${isActive ? "ring-1 ring-teal-500/20" : ""}
              `}
            >
              <span
                className={`text-[10px] font-medium uppercase tracking-wider ${
                  isMuted ? "text-text-muted/30" : "text-text-muted"
                }`}
              >
                {stage.label}
              </span>
              <span
                className={`text-lg font-semibold tabular-nums font-mono leading-none ${
                  isMuted
                    ? "text-text-muted/30"
                    : isActive
                      ? "text-teal-400"
                      : "text-text-primary"
                }`}
              >
                {count}
              </span>
              {!isMuted && pct > 0 && (
                <span className="text-[9px] font-mono text-text-muted/40 tabular-nums">
                  {pct}%
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
