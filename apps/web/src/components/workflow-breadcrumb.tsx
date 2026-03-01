"use client";

import Link from "next/link";

type Stage = "idea" | "proposal" | "decompose" | "tasks" | "execution" | "pr";

const STAGES: { id: Stage; label: string }[] = [
  { id: "idea", label: "Idea" },
  { id: "proposal", label: "Proposal" },
  { id: "decompose", label: "Decompose" },
  { id: "tasks", label: "Tasks" },
  { id: "execution", label: "Execution" },
  { id: "pr", label: "PR" },
];

interface WorkflowBreadcrumbProps {
  currentStage: Stage;
  projectId: string;
  ideaId?: string;
  proposalId?: string;
  taskGroupId?: string;
  prUrl?: string;
}

export function WorkflowBreadcrumb({
  currentStage,
  projectId,
  ideaId,
  proposalId,
  taskGroupId,
  prUrl,
}: WorkflowBreadcrumbProps) {
  const currentIdx = STAGES.findIndex((s) => s.id === currentStage);

  function getHref(stage: Stage): string | null {
    switch (stage) {
      case "idea": return ideaId ? `/projects/${projectId}/ideas` : null;
      case "proposal": return proposalId ? `/projects/${projectId}/proposals/${proposalId}` : null;
      case "decompose": return `/projects/${projectId}/decompose`;
      case "tasks": return `/projects/${projectId}/board`;
      case "execution": return `/projects/${projectId}/agents`;
      case "pr": return prUrl ?? null;
      default: return null;
    }
  }

  // Suppress unused variable lint — taskGroupId is accepted for future use by callers
  void taskGroupId;

  return (
    <div className="flex items-center gap-1 text-[11px]">
      {STAGES.map((stage, i) => {
        const isCurrent = stage.id === currentStage;
        const isPast = i < currentIdx;
        const href = isPast ? getHref(stage.id) : null;
        const isExternal = stage.id === "pr" && prUrl;

        return (
          <span key={stage.id} className="flex items-center gap-1">
            {i > 0 && (
              <svg width="10" height="10" viewBox="0 0 10 10" className={isPast || isCurrent ? "text-text-muted/40" : "text-text-muted/20"}>
                <path d="M3 2l4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
            {href ? (
              isExternal ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="text-teal-400 hover:text-teal-300 transition-colors">
                  {stage.label}
                </a>
              ) : (
                <Link href={href} className="text-teal-400 hover:text-teal-300 transition-colors">
                  {stage.label}
                </Link>
              )
            ) : (
              <span className={
                isCurrent
                  ? "font-medium text-text-primary"
                  : isPast
                    ? "text-teal-400/60"
                    : "text-text-muted/30"
              }>
                {stage.label}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
