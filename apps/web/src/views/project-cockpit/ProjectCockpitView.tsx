import { useProject } from "../../hooks/useProject.js";
import { useTasks, useAgents, useIdeas, useProposals } from "../../hooks/useDaemon.js";
import { usePolling } from "../../hooks/use-polling.js";
import { usePanelState } from "../../hooks/usePanelState.js";
import { api } from "../../lib/api.js";
import type { CostSummary, Decision } from "../../lib/types.js";
import { formatUsd, formatUptime, relativeTime } from "../../lib/format.js";
import {
  Card,
  Metric,
  SectionHeader,
  EmptyState,
  StatusDot,
  Button,
} from "../../components/ui/index.js";
import { SDLCPipeline } from "../../components/SDLCPipeline.js";
import { KanbanBoard } from "../../components/KanbanBoard.js";

/* ─── ProjectCockpitView ─────────────────────────────────── */

export function ProjectCockpitView() {
  const { project, projectId } = useProject();
  const { tasks } = useTasks(projectId ? { projectId } : undefined);
  const { agents } = useAgents();
  const { ideas } = useIdeas(projectId ? { projectId } : undefined);
  const { proposals } = useProposals(projectId ? { projectId } : undefined);
  const { data: costSummary } = usePolling(
    () => (projectId ? api.costs.summary(projectId) : Promise.resolve(null)),
    30_000,
  );
  const { data: decisions } = usePolling(
    () => (projectId ? api.decisions.list(projectId) : Promise.resolve([])),
    30_000,
  );
  const { openPanel } = usePanelState();

  if (!project || !projectId) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="No project selected"
          description="Select a project from the dashboard or projects view"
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
  const costData = costSummary as CostSummary | null;
  const decisionList = (decisions as Decision[] | null) ?? [];
  const recentDecisions = decisionList.slice(0, 5);

  function handleStageClick(stage: string) {
    // For task stages, we could filter the kanban or open a panel
    // For now, this is a placeholder for future interaction
    void stage;
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {/* 1. Project Header */}
        <section>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-semibold text-cream-100">{project.name}</h1>
              <p className="mt-0.5 font-mono text-xs text-cream-500/50">{project.repoPath}</p>
            </div>
            <div className="flex items-center gap-4">
              <Metric label="Agents" value={agentList.length} accent="teal" />
              <Metric
                label="Cost"
                value={costData ? formatUsd(costData.totalCost) : "$0.00"}
                accent="red"
              />
            </div>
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

        {/* 3. Live Kanban */}
        <section>
          <SectionHeader
            title="Tasks"
            count={taskList.length}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openPanel({ type: "create-task", projectId })}
              >
                + New Task
              </Button>
            }
          />
          <div className="mt-3">
            <KanbanBoard projectId={projectId} />
          </div>
        </section>

        {/* 4. Active Agents */}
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
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          openPanel({ type: "agent-theater", sessionId: handle.sessionId })
                        }
                      >
                        View
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => void api.agents.kill(handle.sessionId)}
                      >
                        Kill
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* 5. Recent Decisions */}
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
