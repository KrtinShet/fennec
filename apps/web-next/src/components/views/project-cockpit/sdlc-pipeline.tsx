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

export function SDLCPipeline({ ideas, proposals, tasks, onStageClick }: SDLCPipelineProps) {
  return (
    <div className="flex items-center gap-0 overflow-x-auto py-2">
      {STAGES.map((stage, i) => {
        const count = computeCount(stage.key, ideas, proposals, tasks);
        const isActive = count > 0 && stage.key !== "done";
        const isMuted = count === 0;

        return (
          <div key={stage.key} className="flex items-center shrink-0">
            {i > 0 && (
              <div className="w-6 h-px bg-charcoal-50/30 shrink-0" />
            )}

            <button
              onClick={() => onStageClick(stage.key)}
              className={`
                flex flex-col items-center gap-1 rounded-lg border px-4 py-2.5
                transition-all duration-200
                ${isMuted
                  ? "border-charcoal-50/15 bg-transparent cursor-default"
                  : "border-charcoal-50/30 bg-charcoal-200/60 hover:bg-charcoal-100 hover:border-charcoal-50/50 cursor-pointer"
                }
                ${isActive ? "ring-1 ring-teal-500/20" : ""}
              `}
            >
              <span
                className={`text-[10px] font-medium uppercase tracking-wider ${
                  isMuted ? "text-cream-500/30" : "text-cream-500"
                }`}
              >
                {stage.label}
              </span>
              <span
                className={`text-lg font-semibold tabular-nums font-mono leading-none ${
                  isMuted
                    ? "text-cream-500/30"
                    : isActive
                      ? "text-teal-400"
                      : "text-cream-200"
                } ${isActive ? "animate-pulse-dot" : ""}`}
              >
                {count}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
