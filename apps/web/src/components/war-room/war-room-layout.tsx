"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAgents, useCostSummary, useTasks, useHealth } from "@/hooks/use-queries";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { usePanelState } from "@/hooks/use-panel";
import { SectionHeader, EmptyState, Card } from "@/components/ui";
import { SystemStats } from "./system-stats";
import { AgentCard } from "./agent-card";
import type { AgentCardData, ToolCallEntry } from "./agent-card";
import { AttentionQueue } from "./attention-queue";
import { LiveTimeline } from "./live-timeline";
import type { TimelineEvent } from "./live-timeline";
import type { AgentHandle, AttentionItem, DaemonEvent } from "@/lib/types";

/* ─── Main Layout ──────────────────────────────────────── */

export function WarRoomLayout() {
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();

  // Data fetching with polling
  const { data: agents = [], isLoading: agentsLoading } = useAgents();
  const { data: costSummary, isLoading: costsLoading } = useCostSummary();
  const { data: tasks = [] } = useTasks();
  const { data: health } = useHealth();

  // Local state for real-time events
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [attentionItems, setAttentionItems] = useState<AttentionItem[]>([]);
  const [toolCallsByAgent, setToolCallsByAgent] = useState<Map<string, ToolCallEntry[]>>(new Map());
  const [, setTick] = useState(0);
  const eventIdCounter = useRef(0);

  // Tick for elapsed time updates
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Task title lookup
  const taskTitleMap = useMemo(() => {
    return new Map(tasks.map((t) => [t.id, t.title]));
  }, [tasks]);

  // Handle real-time daemon events
  const handleDaemonEvent = useCallback((event: DaemonEvent) => {
    const { event: eventType, data, ts } = event;

    // Build timeline events from tool calls
    if (eventType === "agent.tool_use" || eventType === "agent.tool_result") {
      const toolName = (data["toolName"] as string) ?? "unknown";
      const sessionId = (data["sessionId"] as string) ?? "";
      const target = (data["filePath"] as string) ?? (data["command"] as string) ?? (data["target"] as string) ?? "";
      const duration = typeof data["durationMs"] === "number" ? data["durationMs"] : null;
      const status = eventType === "agent.tool_result"
        ? (data["error"] ? "error" : "ok")
        : "running";

      const id = `tl-${eventIdCounter.current++}`;

      const timelineEvent: TimelineEvent = {
        id,
        timestamp: ts,
        agentSessionId: sessionId,
        toolName,
        target,
        status: status as "ok" | "error" | "running",
        durationMs: duration,
      };

      setTimelineEvents((prev) => [timelineEvent, ...prev].slice(0, 200));

      // Track tool calls per agent
      if (sessionId) {
        const toolCall: ToolCallEntry = {
          name: toolName,
          durationMs: duration,
          status: status as "ok" | "error" | "running",
          timestamp: ts,
        };

        setToolCallsByAgent((prev) => {
          const next = new Map(prev);
          const existing = next.get(sessionId) ?? [];
          next.set(sessionId, [...existing, toolCall].slice(-10));
          return next;
        });
      }
    }

    // Track attention items
    if (eventType === "agent.stuck" || eventType === "agent.needs_input") {
      const item: AttentionItem = {
        id: `attn-${eventIdCounter.current++}`,
        type: "stuck-agent",
        urgency: "high",
        title: (data["title"] as string) ?? "Agent needs input",
        subtitle: (data["message"] as string) ?? (data["reason"] as string) ?? "",
        entityId: (data["sessionId"] as string) ?? "",
        timestamp: ts,
      };
      setAttentionItems((prev) => [item, ...prev]);
    }

    if (eventType === "ci.failed") {
      const item: AttentionItem = {
        id: `attn-${eventIdCounter.current++}`,
        type: "ci-failed",
        urgency: "critical",
        title: (data["title"] as string) ?? "CI failure",
        subtitle: (data["message"] as string) ?? "",
        entityId: (data["taskId"] as string) ?? "",
        timestamp: ts,
      };
      setAttentionItems((prev) => [item, ...prev]);
    }

    // Invalidate relevant queries on agent lifecycle events
    if (eventType.startsWith("agent.") || eventType.startsWith("task.")) {
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
    }
  }, [queryClient]);

  useDaemonEvents(handleDaemonEvent);

  // Dismiss attention item
  const handleDismiss = useCallback((id: string) => {
    setAttentionItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Respond to attention item (redirect to chat/agent panel)
  const handleRespond = useCallback((item: AttentionItem) => {
    if (item.entityId) {
      openPanel("agent-theater", { sessionId: item.entityId });
    }
  }, [openPanel]);

  // Build agent card data
  const agentCards: AgentCardData[] = useMemo(() => {
    return agents.map((agent) => {
      const agentToolCalls = toolCallsByAgent.get(agent.sessionId) ?? [];
      return {
        agent,
        taskTitle: agent.taskId ? taskTitleMap.get(agent.taskId) : undefined,
        role: deriveRole(agent),
        toolCalls: agentToolCalls,
        cost: 0, // cost per agent not tracked in real-time yet
        model: undefined,
      };
    });
  }, [agents, taskTitleMap, toolCallsByAgent]);

  const isLoading = agentsLoading || costsLoading;

  return (
    <div className="flex-1 overflow-y-auto bg-bg-page">
      <div className="mx-auto max-w-6xl space-y-5 px-6 py-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <SectionHeader title="War Room" count={agents.length} />
          <SystemStats
            agents={agents}
            costSummary={costSummary}
            attentionCount={attentionItems.length}
            daemonUptime={health?.uptime}
            isLoading={isLoading}
          />
        </div>

        {/* Agent Grid */}
        {agentsLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-52 animate-shimmer"> </Card>
            ))}
          </div>
        ) : agents.length === 0 ? (
          <EmptyState
            title="No active agents"
            description="Agents will appear here in real-time when tasks are being executed"
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 stagger-list">
            {agentCards.map((cardData) => (
              <AgentCard
                key={cardData.agent.sessionId}
                data={cardData}
                onClick={() =>
                  openPanel("agent-theater", {
                    taskId: cardData.agent.taskId,
                    sessionId: cardData.agent.sessionId,
                  })
                }
              />
            ))}
          </div>
        )}

        {/* Attention Queue */}
        <AttentionQueue
          items={attentionItems}
          isLoading={false}
          onDismiss={handleDismiss}
          onRespond={handleRespond}
        />

        {/* Live Timeline */}
        <LiveTimeline events={timelineEvents} isLoading={agentsLoading} />
      </div>
    </div>
  );
}

/* ─── Utilities ────────────────────────────────────────── */

function deriveRole(agent: AgentHandle): string {
  const status = agent.status?.toLowerCase() ?? "";
  if (status.includes("remediat")) return "remediation";
  if (status.includes("verif")) return "verifier";
  if (status.includes("scout") || status.includes("scan")) return "scout";
  if (status.includes("chat")) return "chat";
  return "worker";
}
