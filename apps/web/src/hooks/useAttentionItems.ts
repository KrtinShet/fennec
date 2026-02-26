import { useCallback, useState } from "react";
import type { AttentionItem, DaemonEvent } from "../lib/types.js";
import { useTasks, useProposals, useAgents } from "./useDaemon.js";
import { useDaemonEvents } from "./use-daemon-events.js";

const URGENCY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2 };

export function useAttentionItems(projectId?: string): AttentionItem[] {
  const { tasks } = useTasks(projectId ? { projectId } : undefined);
  const { proposals } = useProposals(projectId ? { projectId } : undefined);
  const { agents } = useAgents();

  const [stuckAgents, setStuckAgents] = useState<Map<string, { reason: string; ts: number }>>(new Map());
  const [ciFailures, setCiFailures] = useState<Map<string, { ts: number }>>(new Map());

  const handleEvent = useCallback((event: DaemonEvent) => {
    if (event.event === "agent.stuck" || event.event === "agent:stuck") {
      const sessionId = String(event.data["sessionId"] ?? "");
      const reason = String(event.data["reason"] ?? "Agent is stuck");
      if (sessionId) {
        setStuckAgents((prev) => {
          const next = new Map(prev);
          next.set(sessionId, { reason, ts: event.ts });
          return next;
        });
      }
    }

    if (event.event === "ci.failed" || event.event === "ci:failed") {
      const taskId = String(event.data["taskId"] ?? event.data["id"] ?? "");
      if (taskId) {
        setCiFailures((prev) => {
          const next = new Map(prev);
          next.set(taskId, { ts: event.ts });
          return next;
        });
      }
    }
  }, []);

  useDaemonEvents(handleEvent);

  const items: AttentionItem[] = [];

  // Tasks in review
  if (tasks) {
    for (const task of tasks) {
      if (task.status === "review") {
        items.push({
          id: `review-${task.id}`,
          type: "pending-review",
          urgency: "high",
          title: task.title,
          subtitle: "Awaiting code review",
          entityId: task.id,
          timestamp: new Date(task.updatedAt).getTime(),
        });
      }
    }
  }

  // Proposals pending review
  if (proposals) {
    for (const proposal of proposals) {
      if (proposal.status === "pending") {
        items.push({
          id: `proposal-${proposal.id}`,
          type: "proposal-review",
          urgency: "medium",
          title: proposal.title,
          subtitle: "Proposal submitted for review",
          entityId: proposal.id,
          timestamp: new Date(proposal.updatedAt).getTime(),
        });
      }
    }
  }

  // Stuck agents
  for (const [sessionId, info] of stuckAgents) {
    const agent = agents?.find((a) => a.sessionId === sessionId);
    if (agent) {
      items.push({
        id: `stuck-${sessionId}`,
        type: "stuck-agent",
        urgency: "critical",
        title: `Agent ${sessionId.slice(0, 8)} stuck`,
        subtitle: info.reason,
        entityId: sessionId,
        timestamp: info.ts,
      });
    }
  }

  // CI failures
  for (const [taskId, info] of ciFailures) {
    items.push({
      id: `ci-${taskId}`,
      type: "ci-failed",
      urgency: "critical",
      title: "CI Failed",
      subtitle: `Task ${taskId.slice(0, 8)}`,
      entityId: taskId,
      timestamp: info.ts,
    });
  }

  // Sort by urgency (critical first) then by recency
  items.sort((a, b) => {
    const urgDiff = (URGENCY_ORDER[a.urgency] ?? 9) - (URGENCY_ORDER[b.urgency] ?? 9);
    if (urgDiff !== 0) return urgDiff;
    return b.timestamp - a.timestamp;
  });

  return items;
}
