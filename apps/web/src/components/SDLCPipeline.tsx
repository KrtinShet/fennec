import type { Idea, Proposal, Task } from "../lib/types.js";

/* ─── Stage definitions ──────────────────────────────────── */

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

/* ─── Props ──────────────────────────────────────────────── */

interface SDLCPipelineProps {
  ideas: Idea[];
  proposals: Proposal[];
  tasks: Task[];
  onStageClick: (stage: string, entityIds?: string[]) => void;
}

/* ─── Count derivation ───────────────────────────────────── */

function computeCount(
  stage: string,
  ideas: Idea[],
  proposals: Proposal[],
  tasks: Task[],
): { count: number; ids: string[] } {
  switch (stage) {
    case "ideas": {
      const matching = ideas.filter((i) => i.status === "open");
      return { count: matching.length, ids: matching.map((i) => i.id) };
    }
    case "elaborating": {
      const matching = ideas.filter((i) => i.status === "elaborating");
      return { count: matching.length, ids: matching.map((i) => i.id) };
    }
    case "proposals": {
      const matching = proposals.filter(
        (p) => p.status === "draft" || p.status === "pending",
      );
      return { count: matching.length, ids: matching.map((p) => p.id) };
    }
    default: {
      const matching = tasks.filter((t) => t.status === stage);
      return { count: matching.length, ids: matching.map((t) => t.id) };
    }
  }
}

/* ─── SDLCPipeline ───────────────────────────────────────── */

export function SDLCPipeline({ ideas, proposals, tasks, onStageClick }: SDLCPipelineProps) {
  return (
    <div className="flex items-center gap-0 overflow-x-auto py-2">
      {STAGES.map((stage, i) => {
        const { count, ids } = computeCount(stage.key, ideas, proposals, tasks);
        const isActive = count > 0 && stage.key !== "done";
        const isMuted = count === 0;

        return (
          <div key={stage.key} className="flex items-center shrink-0">
            {/* Connector line */}
            {i > 0 && (
              <div className="w-6 h-px bg-charcoal-50/30 shrink-0" />
            )}

            {/* Node */}
            <button
              onClick={() => onStageClick(stage.key, ids.length > 0 ? ids : undefined)}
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
