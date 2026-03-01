"use client";

import { use, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProject, useTasks, useAgents, useIdeas, useProposals, useTaskGroups } from "@/hooks/use-queries";

const TABS = [
  { href: "", label: "Overview" },
  { href: "/board", label: "Board" },
  { href: "/groups", label: "Groups" },
  { href: "/chat", label: "Chat" },
  { href: "/ideas", label: "Ideas" },
  { href: "/proposals", label: "Proposals" },
  { href: "/decisions", label: "Decisions" },
  { href: "/agents", label: "Agents" },
  { href: "/prs", label: "PRs" },
  { href: "/dag", label: "DAG" },
  { href: "/activity", label: "Activity" },
  { href: "/observability", label: "Observability" },
  { href: "/documents", label: "Docs" },
  { href: "/settings", label: "Settings" },
] as const;

export default function ProjectLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const pathname = usePathname();
  const { data: project } = useProject(id);
  const { data: tasks } = useTasks({ projectId: id });
  const { data: agents } = useAgents();
  const { data: ideas } = useIdeas({ projectId: id });
  const { data: proposals } = useProposals({ projectId: id });
  const { data: taskGroups } = useTaskGroups({ projectId: id });

  const taskCount = tasks?.length ?? 0;
  const openIdeaCount = (ideas ?? []).filter((i) => i.status === "open" || i.status === "elaborating").length;
  const pendingProposalCount = (proposals ?? []).filter((p) => p.status === "pending" || p.status === "draft").length;
  const projectAgents = (agents ?? []).filter(
    (a) => a.taskId && tasks?.some((t) => t.id === a.taskId),
  );

  const groupCount = taskGroups?.length ?? 0;

  const tabCounts: Record<string, number> = {
    "/board": taskCount,
    "/groups": groupCount,
    "/ideas": openIdeaCount,
    "/proposals": pendingProposalCount,
    "/agents": projectAgents.length,
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Project header */}
      <div className="border-b border-border-default px-5 py-3">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-lg font-semibold text-text-primary">
              {project?.name ?? "Loading..."}
            </h1>
            {project && (
              <p className="mt-0.5 font-mono text-xs text-text-muted/50">
                {project.repoPath}
              </p>
            )}
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-text-muted">Tasks</span>
              <span className="font-mono font-medium text-text-primary tabular-nums">
                {taskCount}
              </span>
            </div>
            {projectAgents.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse-dot" />
                <span className="font-mono font-medium text-teal-300 tabular-nums">
                  {projectAgents.length}
                </span>
                <span className="text-text-muted">agents</span>
              </div>
            )}
          </div>
        </div>

        {/* Sub-navigation */}
        <nav className="mt-3 flex items-center gap-1">
          {TABS.map((tab) => {
            const href = `/projects/${id}${tab.href}`;
            const isActive = tab.href === ""
              ? pathname === `/projects/${id}`
              : pathname.startsWith(href);
            const count = tabCounts[tab.href];

            return (
              <Link
                key={tab.href}
                href={href}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-bg-elevated text-text-primary"
                    : "text-text-muted hover:text-text-secondary hover:bg-bg-sunken"
                }`}
              >
                {tab.label}
                {count != null && count > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-mono tabular-nums leading-none ${
                    isActive ? "bg-text-muted/20 text-text-secondary" : "bg-bg-sunken text-text-muted/60"
                  }`}>
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Page content */}
      <div className="flex flex-1 flex-col overflow-auto">{children}</div>
    </div>
  );
}
