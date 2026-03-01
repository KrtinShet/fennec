"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProject } from "@/hooks/use-queries";

const ROUTE_LABELS: Record<string, string> = {
  "": "Mission Control",
  projects: "Projects",
  chat: "Chat",
  terminal: "Terminal",
  costs: "Costs",
  settings: "Settings",
};

const PROJECT_SUB_LABELS: Record<string, string> = {
  board: "Board",
  ideas: "Ideas",
  proposals: "Proposals",
  agents: "Agents",
  documents: "Documents",
  activity: "Activity",
  decisions: "Decisions",
  dag: "DAG",
  chat: "Chat",
  settings: "Settings",
};

interface Crumb {
  label: string;
  href: string;
}

function ProjectCrumb({ projectId }: { projectId: string }) {
  const { data: project } = useProject(projectId);
  return <span className="text-teal-400">{project?.name ?? projectId.slice(0, 8)}</span>;
}

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  // Check if this is a project route
  const isProjectRoute = segments[0] === "projects" && segments.length >= 2;
  const projectId = isProjectRoute ? segments[1] : undefined;

  const crumbs: Crumb[] = [{ label: "Fennec", href: "/" }];

  if (isProjectRoute && projectId) {
    crumbs.push({ label: "Projects", href: "/projects" });
    // Project name crumb is rendered specially
  } else if (segments.length > 0) {
    const firstSegment = segments[0];
    if (firstSegment) {
      const label = ROUTE_LABELS[firstSegment] ?? firstSegment;
      crumbs.push({ label, href: `/${firstSegment}` });
    }
  }

  return (
    <div className="flex items-center gap-2">
      {crumbs.map((crumb, i) => (
        <span key={crumb.href} className="flex items-center gap-2">
          {i > 0 && <span className="text-[11px] text-text-muted/50">/</span>}
          {i < crumbs.length - 1 || isProjectRoute ? (
            <Link
              href={crumb.href}
              className="text-[12px] text-text-muted hover:text-text-secondary transition-colors"
            >
              {crumb.label}
            </Link>
          ) : (
            <span className="text-[13px] font-semibold text-text-primary">
              {crumb.label}
            </span>
          )}
        </span>
      ))}
      {isProjectRoute && projectId && (
        <>
          <span className="text-[11px] text-text-muted/50">/</span>
          <Link
            href={`/projects/${projectId}`}
            className="text-[12px] text-text-muted hover:text-text-secondary transition-colors"
          >
            <ProjectCrumb projectId={projectId} />
          </Link>
          {segments[2] && PROJECT_SUB_LABELS[segments[2]] && (
            <>
              <span className="text-[11px] text-text-muted/50">/</span>
              <span className="text-[13px] font-semibold text-text-primary">
                {PROJECT_SUB_LABELS[segments[2]]}
              </span>
            </>
          )}
        </>
      )}
    </div>
  );
}
