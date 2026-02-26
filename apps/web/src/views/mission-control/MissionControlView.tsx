import { useCallback, useMemo, useState } from "react";
import { api } from "../../lib/api.js";
import type {
  AttentionItem,
  DaemonEvent,
  Project,
} from "../../lib/types.js";
import { useTasks, useAgents, useProposals } from "../../hooks/useDaemon.js";
import { usePolling } from "../../hooks/use-polling.js";
import { usePanelState } from "../../hooks/usePanelState.js";
import { useDaemonEvents } from "../../hooks/use-daemon-events.js";
import { AttentionQueue } from "../../components/AttentionQueue.js";
import { LiveWorkStream } from "../../components/LiveWorkStream.js";
import { SystemPulse } from "../../components/SystemPulse.js";

/* ─── MissionControlView ───────────────────────────────── */

interface MissionControlViewProps {
  onProjectSelect: (project: Project) => void;
}

export function MissionControlView({ onProjectSelect }: MissionControlViewProps) {
  const { data: projects } = usePolling(() => api.projects.list(), 15_000);
  const { data: costSummary } = usePolling(() => api.costs.summary(), 30_000);
  const { tasks } = useTasks();
  const { agents } = useAgents();
  const { proposals } = useProposals();
  const { openPanel } = usePanelState();

  /* ─── WebSocket events for work stream ─────────────── */

  const [events, setEvents] = useState<DaemonEvent[]>([]);

  const handleEvent = useCallback((event: DaemonEvent) => {
    if (event.event === "ping" || (event.data && "type" in event.data && event.data["type"] === "ping")) return;
    setEvents((prev) => {
      const next = [event, ...prev];
      return next.length > 100 ? next.slice(0, 100) : next;
    });
  }, []);

  useDaemonEvents(handleEvent);

  /* ─── Derived data ─────────────────────────────────── */

  const projectList = (projects as Project[] | null) ?? [];
  const taskList = tasks ?? [];
  const agentList = agents ?? [];
  const proposalList = proposals ?? [];

  /* ─── Attention items ──────────────────────────────── */

  const attentionItems = useMemo<AttentionItem[]>(() => {
    const items: AttentionItem[] = [];

    // Stuck agents
    for (const agent of agentList) {
      if (agent.status === "stuck") {
        items.push({
          id: `stuck-${agent.sessionId}`,
          type: "stuck-agent",
          urgency: "critical",
          title: `Agent ${agent.sessionId.slice(0, 8)} stuck`,
          subtitle: agent.taskId ? `Task ${agent.taskId.slice(0, 8)}` : "",
          entityId: agent.sessionId,
          timestamp: agent.startedAt ?? Date.now(),
        });
      }
    }

    // Tasks in review
    for (const task of taskList) {
      if (task.status === "review") {
        items.push({
          id: `review-${task.id}`,
          type: "pending-review",
          urgency: "high",
          title: task.title.slice(0, 40),
          subtitle: "Needs review",
          entityId: task.id,
          timestamp: new Date(task.updatedAt).getTime(),
        });
      }
    }

    // Pending proposals
    for (const proposal of proposalList) {
      if (proposal.status === "pending") {
        items.push({
          id: `proposal-${proposal.id}`,
          type: "proposal-review",
          urgency: "medium",
          title: proposal.title.slice(0, 40),
          subtitle: "Proposal awaiting review",
          entityId: proposal.id,
          timestamp: new Date(proposal.updatedAt).getTime(),
        });
      }
    }

    // Sort by urgency then recency
    const urgencyOrder = { critical: 0, high: 1, medium: 2 };
    items.sort((a, b) => {
      const ud = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
      if (ud !== 0) return ud;
      return b.timestamp - a.timestamp;
    });

    return items;
  }, [agentList, taskList, proposalList]);

  /* ─── Handlers ─────────────────────────────────────── */

  function handleAttentionClick(item: AttentionItem) {
    switch (item.type) {
      case "stuck-agent":
        openPanel({ type: "agent-theater", sessionId: item.entityId });
        break;
      case "pending-review":
        openPanel({ type: "task-detail", taskId: item.entityId });
        break;
      case "proposal-review":
        openPanel({ type: "idea-wizard", ideaId: item.entityId });
        break;
      case "ci-failed":
      case "blocked-task":
        openPanel({ type: "task-detail", taskId: item.entityId });
        break;
    }
  }

  function handleAgentClick(sessionId: string) {
    openPanel({ type: "agent-theater", sessionId });
  }

  function handleTaskClick(taskId: string) {
    openPanel({ type: "task-detail", taskId });
  }

  /* ─── Render ───────────────────────────────────────── */

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Attention Queue — full width top bar */}
      <AttentionQueue items={attentionItems} onItemClick={handleAttentionClick} />

      {/* Main content: stream + pulse */}
      <div className="flex flex-1 gap-6 overflow-hidden px-6 pb-6 pt-3">
        {/* Left: Live Work Stream */}
        <div className="flex-[3] min-w-0 overflow-y-auto">
          <LiveWorkStream
            events={events}
            onAgentClick={handleAgentClick}
            onTaskClick={handleTaskClick}
          />
        </div>

        {/* Right: System Pulse */}
        <div className="flex-[2] min-w-0 overflow-y-auto">
          <SystemPulse
            agents={agentList}
            costSummary={costSummary ?? null}
            tasks={taskList}
            projects={projectList}
            onProjectClick={onProjectSelect}
          />
        </div>
      </div>
    </div>
  );
}
