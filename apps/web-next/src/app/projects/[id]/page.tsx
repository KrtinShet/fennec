"use client";

import { use } from "react";
import { useProject, useTasks, useAgents, useIdeas, useProposals, useCostSummary, useDecisions } from "@/hooks/use-queries";
import { api } from "@/lib/api";
import { formatUsd, relativeTime } from "@/lib/format";
import { Card, Metric, SectionHeader, EmptyState, StatusDot, Button } from "@/components/ui";
import { SDLCPipeline } from "@/components/views/project-cockpit/sdlc-pipeline";

export default function ProjectOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: project } = useProject(id);
  const { data: tasks } = useTasks({ projectId: id });
  const { data: agents } = useAgents();
  const { data: ideas } = useIdeas({ projectId: id });
  const { data: proposals } = useProposals({ projectId: id });
  const { data: costSummary } = useCostSummary(id);
  const { data: decisions } = useDecisions(id);

  if (!project) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="Loading project..."
          description="Fetching project data from the daemon"
        />
      </div>
    );
  }

  const taskList = tasks ?? [];
  const ideaList = ideas ?? [];
  const proposalList = proposals ?? [];
  const agentList = (agents ?? []).filter(
    (a) => a.taskId && taskList.some((t) => t.id === a.taskId),
  );
  const decisionList = decisions ?? [];
  const recentDecisions = decisionList.slice(0, 5);

  function handleStageClick(_stage: string) {
    // TODO: filter kanban or navigate when panel infra is ready
  }

  function formatUptime(startedAt: number): string {
    const seconds = Math.floor((Date.now() - startedAt) / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (minutes < 60) return `${minutes}m ${secs}s`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {/* 1. Stats bar */}
        <section>
          <div className="flex items-center gap-6">
            <Metric label="Tasks" value={taskList.length} />
            <Metric label="Active Agents" value={agentList.length} accent="teal" />
            <Metric label="Open Ideas" value={ideaList.filter((i) => i.status === "open").length} />
            <Metric label="Proposals" value={proposalList.filter((p) => p.status === "pending").length} />
            <Metric
              label="Cost"
              value={costSummary ? formatUsd(costSummary.totalCost) : "$0.00"}
              accent="red"
            />
          </div>
        </section>

        {/* 2. SDLC Pipeline */}
        <section>
          <SectionHeader title="SDLC Pipeline" />
          <Card className="mt-3 px-4 py-3 overflow-x-auto">
            <SDLCPipeline
              ideas={ideaList}
              proposals={proposalList}
              tasks={taskList}
              onStageClick={handleStageClick}
            />
          </Card>
        </section>

        {/* 3. Active Agents */}
        {agentList.length > 0 && (
          <section>
            <SectionHeader title="Active Agents" count={agentList.length} />
            <div className="mt-3 space-y-1.5">
              {agentList.map((handle) => {
                const elapsed = handle.startedAt ? formatUptime(handle.startedAt) : "--";
                const task = taskList.find((t) => t.id === handle.taskId);

                return (
                  <Card
                    key={handle.sessionId}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <StatusDot status="active" pulse />
                    <span className="font-mono text-xs text-cream-200 truncate">
                      {handle.sessionId.slice(0, 12)}
                    </span>
                    {task && (
                      <span className="text-[11px] text-cream-500 truncate flex-1 min-w-0">
                        {task.title}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-cream-500/40 tabular-nums shrink-0">
                      {elapsed}
                    </span>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void api.agents.kill(handle.sessionId)}
                    >
                      Kill
                    </Button>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. Recent Decisions */}
        <section>
          <SectionHeader title="Recent Decisions" count={recentDecisions.length} />
          <div className="mt-3 space-y-1.5">
            {recentDecisions.length === 0 ? (
              <Card className="px-4 py-8">
                <EmptyState title="No decisions logged" description="Decisions will appear here as the project evolves" />
              </Card>
            ) : (
              recentDecisions.map((decision) => (
                <Card key={decision.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-cream-200 truncate">
                        {decision.title}
                      </p>
                      {decision.rationale && (
                        <p className="mt-0.5 text-xs text-cream-500 line-clamp-2">
                          {decision.rationale}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-cream-500/40 tabular-nums">
                      {relativeTime(decision.createdAt)}
                    </span>
                  </div>
                </Card>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
