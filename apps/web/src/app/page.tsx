"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { AttentionItem, DaemonEvent } from "@/lib/types";
import { useProjects, useTasks, useAgents, useProposals, useCostSummary } from "@/hooks/use-queries";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { usePanelState } from "@/hooks/use-panel";
import { Button } from "@/components/ui";
import { AttentionQueue } from "@/components/views/mission-control/attention-queue";
import { LiveWorkStream } from "@/components/views/mission-control/live-work-stream";
import { SystemPulse } from "@/components/views/mission-control/system-pulse";

export default function DashboardPage() {
  const router = useRouter();
  const { data: projects } = useProjects();
  const { data: costSummary } = useCostSummary();
  const { data: tasks } = useTasks();
  const { data: agents } = useAgents();
  const { data: proposals } = useProposals();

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

  const projectList = projects ?? [];
  const taskList = tasks ?? [];
  const agentList = agents ?? [];
  const proposalList = proposals ?? [];

  // Redirect to onboarding if no projects (only after data has loaded)
  const projectsLoaded = projects !== undefined;
  useEffect(() => {
    if (projectsLoaded && projectList.length === 0) {
      router.push("/onboarding");
    }
  }, [projectsLoaded, projectList.length, router]);

  /* ─── Attention items ──────────────────────────────── */

  const attentionItems = useMemo<AttentionItem[]>(() => {
    const items: AttentionItem[] = [];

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

    const urgencyOrder = { critical: 0, high: 1, medium: 2 };
    items.sort((a, b) => {
      const ud = urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
      if (ud !== 0) return ud;
      return b.timestamp - a.timestamp;
    });

    return items;
  }, [agentList, taskList, proposalList]);

  /* ─── Panel ───────────────────────────────────────── */

  const { openPanel } = usePanelState();

  /* ─── Handlers ─────────────────────────────────────── */

  function handleAttentionClick(item: AttentionItem) {
    switch (item.type) {
      case "stuck-agent":
        openPanel("agent-theater", { sessionId: item.entityId });
        break;
      case "pending-review":
      case "ci-failed":
      case "blocked-task":
        openPanel("task-detail", { taskId: item.entityId });
        break;
      case "proposal-review": {
        const proposal = proposalList.find((p) => p.id === item.entityId);
        if (proposal) {
          router.push(`/projects/${proposal.projectId}/proposals/${proposal.id}`);
        }
        break;
      }
    }
  }

  function handleAgentClick(sessionId: string) {
    openPanel("agent-theater", { sessionId });
  }

  function handleTaskClick(taskId: string) {
    openPanel("task-detail", { taskId });
  }

  /* ─── Render ───────────────────────────────────────── */

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Attention Queue -- full width top bar */}
      <AttentionQueue items={attentionItems} onItemClick={handleAttentionClick} />

      {/* Header bar with New Project CTA */}
      <div className="flex items-center justify-between px-6 pt-4 pb-0">
        <span className="text-xs text-text-muted/50">Mission Control</span>
        <Link href="/onboarding">
          <Button size="sm" variant="secondary">+ Connect repo</Button>
        </Link>
      </div>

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
            onAgentClick={handleAgentClick}
          />
        </div>
      </div>
    </div>
  );
}
