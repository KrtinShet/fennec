"use client";

import { useDecisions } from "@/hooks/use-queries";
import { relativeTime } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui";

interface DecisionTrailProps {
  projectId: string;
}

export function DecisionTrail({ projectId }: DecisionTrailProps) {
  const { data: decisions, isLoading } = useDecisions(projectId);
  const decisionList = decisions ?? [];

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="h-20 animate-shimmer">{" "}</Card>
        ))}
      </div>
    );
  }

  if (decisionList.length === 0) {
    return (
      <EmptyState
        title="No decisions recorded"
        description="Architectural decisions will appear here as they are logged through proposals, decompositions, or manual entries."
      />
    );
  }

  return (
    <div className="relative">
      {/* Vertical timeline line */}
      <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border-default" />

      <div className="space-y-4">
        {decisionList.map((decision, idx) => (
          <div key={decision.id} className="relative pl-7">
            {/* Timeline dot */}
            <div
              className={`absolute left-0 top-1.5 h-[15px] w-[15px] rounded-full border-2 ${
                idx === 0
                  ? "border-teal-500 bg-teal-500/20"
                  : "border-border-default bg-bg-surface"
              }`}
            />

            <Card className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text-primary">
                    {decision.title}
                  </p>
                  {decision.rationale && (
                    <p className="mt-1.5 text-xs text-text-secondary leading-relaxed line-clamp-3">
                      {decision.rationale}
                    </p>
                  )}
                  {decision.context && (
                    <div className="mt-2">
                      <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted/50">
                        Context
                      </span>
                      <p className="mt-0.5 text-xs text-text-muted leading-relaxed line-clamp-2">
                        {decision.context}
                      </p>
                    </div>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[10px] text-text-muted/40 tabular-nums whitespace-nowrap">
                  {relativeTime(decision.createdAt)}
                </span>
              </div>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
