"use client";

import Link from "next/link";

interface EntityCardProps {
  entityType: "idea" | "proposal" | "task";
  title: string;
  entityId: string;
  projectId?: string;
}

const ENTITY_CONFIG = {
  idea: {
    label: "Idea",
    color: "text-amber-300",
    bgColor: "bg-amber-500/10 border-amber-500/30",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
      </svg>
    ),
    getLink: (projectId: string | undefined, _entityId: string) =>
      projectId ? `/projects/${projectId}/ideas` : null,
  },
  proposal: {
    label: "Proposal",
    color: "text-violet-300",
    bgColor: "bg-violet-500/10 border-violet-500/30",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
    getLink: (projectId: string | undefined, entityId: string) =>
      projectId ? `/projects/${projectId}/proposals/${entityId}` : null,
  },
  task: {
    label: "Task",
    color: "text-teal-300",
    bgColor: "bg-teal-500/10 border-teal-500/30",
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
    getLink: (projectId: string | undefined, _entityId: string) =>
      projectId ? `/projects/${projectId}/board` : null,
  },
};

export function EntityCard({ entityType, title, entityId, projectId }: EntityCardProps) {
  const config = ENTITY_CONFIG[entityType];
  const link = config.getLink(projectId, entityId);

  return (
    <div className={`my-2 rounded-lg border px-4 py-3 ${config.bgColor} animate-fade-in`}>
      <div className="flex items-center gap-2">
        <span className={config.color}>{config.icon}</span>
        <span className={`text-xs font-semibold uppercase tracking-wide ${config.color}`}>
          {config.label} Created
        </span>
      </div>
      <p className="mt-1 text-sm font-medium text-text-primary">{title}</p>
      <p className="mt-0.5 text-[10px] text-text-muted font-mono">{entityId}</p>
      {link && (
        <Link
          href={link}
          className={`mt-2 inline-flex items-center gap-1 text-xs font-medium ${config.color} hover:underline`}
        >
          View {config.label}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </Link>
      )}
    </div>
  );
}

/** Parse a fennec entity creation tool result and extract entity info */
export function parseEntityCreation(
  toolName: string,
  content: string,
): { entityType: "idea" | "proposal" | "task"; title: string; entityId: string; projectId?: string } | null {
  // Match fennec_create_* tool names
  const match = /^fennec_create_(idea|proposal|task)$/i.exec(toolName);
  if (!match) return null;

  const entityType = match[1]!.toLowerCase() as "idea" | "proposal" | "task";

  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const entityId = (parsed["id"] as string) ?? "";
    const title = (parsed["title"] as string) ?? "Untitled";
    const projectId = parsed["projectId"] as string | undefined;
    return { entityType, title, entityId, projectId };
  } catch {
    return null;
  }
}
