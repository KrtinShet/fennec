"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAgents, useTasks } from "@/hooks/use-queries";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { usePanelState } from "@/hooks/use-panel";
import {
  Button,
  Card,
  EmptyState,
  SectionHeader,
  StatusDot,
} from "@/components/ui";
import type { AgentHandle } from "@/lib/types";

/* ─── Helpers ──────────────────────────────────────────── */

function formatElapsed(startedAt: number | undefined): string {
  if (!startedAt) return "--:--";
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

/* ─── Send Message Form ────────────────────────────────── */

function SendForm({
  sessionId,
  onSent,
}: {
  sessionId: string;
  onSent: () => void;
}) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await api.agents.send(sessionId, trimmed);
      setMessage("");
      onSent();
    } catch {
      // form stays open for retry
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
      <input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Send a message to this agent..."
        className="flex-1 rounded-lg border border-border-default bg-bg-surface/60 px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted/40 outline-none focus:border-teal-500/40"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={sending || !message.trim()}>
        {sending ? "Sending..." : "Send"}
      </Button>
    </form>
  );
}

/* ─── Agent Card ───────────────────────────────────────── */

function AgentCard({
  agent,
  taskTitle,
  elapsed,
  onOpenPanel,
}: {
  agent: AgentHandle;
  taskTitle: string | undefined;
  elapsed: string;
  onOpenPanel: () => void;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [showSend, setShowSend] = useState(false);
  const [killing, setKilling] = useState(false);

  async function handleKill() {
    setKilling(true);
    try {
      await api.agents.kill(agent.sessionId);
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      toast.success("Agent killed");
    } catch {
      toast.error("Failed to kill agent");
    } finally {
      setKilling(false);
    }
  }

  return (
    <Card
      className="px-5 py-4 cursor-pointer hover:border-border-default transition-colors"
      onClick={onOpenPanel}
    >
      <div className="flex items-start gap-3">
        {/* Status indicator */}
        <div className="mt-1">
          <StatusDot status="active" pulse />
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {/* Session ID */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-text-primary">
              {agent.sessionId.slice(0, 12)}
            </span>
            {agent.pid && (
              <span className="font-mono text-[10px] text-text-muted/40">
                PID {agent.pid}
              </span>
            )}
          </div>

          {/* Task */}
          {taskTitle ? (
            <p className="text-xs text-text-muted truncate">{taskTitle}</p>
          ) : (
            <p className="text-xs text-text-muted/40 italic">No linked task</p>
          )}

          {/* Elapsed */}
          <p className="font-mono text-[11px] tabular-nums text-text-muted/40">
            Running for {elapsed}
          </p>

          {/* Send form (toggled) */}
          {showSend && (
            <SendForm
              sessionId={agent.sessionId}
              onSent={() => setShowSend(false)}
            />
          )}
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowSend(!showSend)}
          >
            {showSend ? "Cancel" : "Send"}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={killing}
            onClick={handleKill}
          >
            {killing ? "Killing..." : "Kill"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

/* ─── Page ─────────────────────────────────────────────── */

export default function AgentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: allAgents, isLoading: agentsLoading } = useAgents();
  const { data: tasks } = useTasks({ projectId: id });
  const { openPanel } = usePanelState();
  const [, setTick] = useState(0);

  // Build a set of task IDs for this project
  const projectTaskIds = useMemo(() => {
    if (!tasks) return new Set<string>();
    return new Set(tasks.map((t) => t.id));
  }, [tasks]);

  // Filter agents to this project
  const agents = useMemo(() => {
    if (!allAgents) return [];
    return allAgents.filter(
      (a) => a.taskId && projectTaskIds.has(a.taskId),
    );
  }, [allAgents, projectTaskIds]);

  // Build a map of task ID -> title for quick lookup
  const taskTitleMap = useMemo(() => {
    if (!tasks) return new Map<string, string>();
    return new Map(tasks.map((t) => [t.id, t.title]));
  }, [tasks]);

  // Tick every second to update elapsed times
  useEffect(() => {
    const interval = setInterval(() => {
      setTick((t) => t + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto bg-bg-page">
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-6">
        <SectionHeader title="Active Agents" count={agents.length} />

        {agentsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-20 animate-shimmer">
                {" "}
              </Card>
            ))}
          </div>
        ) : agents.length === 0 ? (
          <EmptyState
            title="No active agents"
            description="Agents will appear here when tasks are being executed for this project"
          />
        ) : (
          <div className="space-y-3">
            {agents.map((agent) => (
              <AgentCard
                key={agent.sessionId}
                agent={agent}
                taskTitle={
                  agent.taskId
                    ? taskTitleMap.get(agent.taskId)
                    : undefined
                }
                elapsed={formatElapsed(agent.startedAt)}
                onOpenPanel={() =>
                  openPanel("agent-theater", {
                    taskId: agent.taskId,
                    sessionId: agent.sessionId,
                  })
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
