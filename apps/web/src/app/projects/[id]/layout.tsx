"use client";

import { use, useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProject, useTasks, useAgents, useIdeas, useProposals, useTaskGroups } from "@/hooks/use-queries";

const PRIMARY_TABS = [
  { href: "", label: "Overview" },
  { href: "/board", label: "Board" },
  { href: "/chat", label: "Chat" },
  { href: "/decompose", label: "Decompose" },
] as const;

const MORE_TABS = [
  { href: "/groups", label: "Groups" },
  { href: "/missions", label: "Missions" },
  { href: "/ideas", label: "Ideas" },
  { href: "/proposals", label: "Proposals" },
  { href: "/agents", label: "Agents" },
  { href: "/prs", label: "PRs" },
  { href: "/decisions", label: "Decisions" },
  { href: "/dag", label: "DAG" },
  { href: "/activity", label: "Activity" },
  { href: "/documents", label: "Docs" },
  { href: "/observability", label: "Observability" },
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

  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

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

  const moreTabActive = MORE_TABS.some((tab) => {
    const href = `/projects/${id}${tab.href}`;
    return pathname.startsWith(href);
  });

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
          {PRIMARY_TABS.map((tab) => {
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

          {/* More dropdown */}
          <div ref={moreRef} className="relative">
            <button
              onClick={() => setMoreOpen((o) => !o)}
              className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                moreTabActive
                  ? "bg-bg-elevated text-text-primary"
                  : "text-text-muted hover:text-text-secondary hover:bg-bg-sunken"
              }`}
            >
              More
              {moreTabActive && <span className="h-1.5 w-1.5 rounded-full bg-teal-400 ml-0.5" />}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${moreOpen ? "rotate-180" : ""}`}>
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {moreOpen && (
              <div className="absolute left-0 top-full mt-1 z-50 min-w-[160px] rounded-xl border border-border-default bg-bg-surface shadow-lg py-1">
                {MORE_TABS.map((tab) => {
                  const href = `/projects/${id}${tab.href}`;
                  const isActive = pathname.startsWith(href);
                  const count = tabCounts[tab.href];
                  return (
                    <Link
                      key={tab.href}
                      href={href}
                      onClick={() => setMoreOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                        isActive
                          ? "bg-bg-elevated text-text-primary font-medium"
                          : "text-text-muted hover:text-text-secondary hover:bg-bg-sunken"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {count != null && count > 0 && (
                        <span className="ml-3 rounded-full bg-bg-sunken px-1.5 py-0.5 text-[9px] font-mono tabular-nums leading-none text-text-muted/60">
                          {count}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Page content */}
      <div className="flex flex-1 flex-col overflow-auto">{children}</div>
    </div>
  );
}
