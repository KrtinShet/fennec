"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAgents } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { Button, Badge, StatusDot } from "@/components/ui";

function truncateId(id: string, len = 8): string {
  return id.length > len ? `${id.slice(0, len)}...` : id;
}

function formatElapsed(startedAt: number | undefined): string {
  if (!startedAt) return "--";
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (minutes < 60) return `${minutes}m ${secs}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

function agentStatusToDot(status: string | undefined): "active" | "idle" | "stuck" | "pending" | "default" {
  switch (status) {
    case "running": return "active";
    case "idle": return "idle";
    case "stuck": return "stuck";
    case "pending": return "pending";
    default: return "default";
  }
}

export function AgentTheaterPanel(props: Record<string, unknown>) {
  const sessionId = props.sessionId as string | undefined;
  const queryClient = useQueryClient();
  const { closePanel } = usePanelState();
  const { data: agents } = useAgents();

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [killing, setKilling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState("");

  const agent = useMemo(
    () => agents?.find((a) => a.sessionId === sessionId),
    [agents, sessionId],
  );

  // Update elapsed time every second
  useEffect(() => {
    if (!agent?.startedAt) return;
    setElapsed(formatElapsed(agent.startedAt));
    const interval = setInterval(() => {
      setElapsed(formatElapsed(agent.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [agent?.startedAt]);

  const handleSend = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!sessionId || !message.trim()) return;
      setSending(true);
      setError(null);
      try {
        await api.agents.send(sessionId, message.trim());
        setMessage("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to send message");
      } finally {
        setSending(false);
      }
    },
    [sessionId, message],
  );

  const handleKill = useCallback(async () => {
    if (!sessionId) return;
    setKilling(true);
    setError(null);
    try {
      await api.agents.kill(sessionId);
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      closePanel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to kill agent");
    } finally {
      setKilling(false);
    }
  }, [sessionId, queryClient, closePanel]);

  if (!sessionId) {
    return (
      <div className="flex items-center justify-center p-8 text-sm text-cream-500">
        No agent selected
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-5">
      {/* Header */}
      <div>
        <h3 className="text-sm font-semibold text-cream-100">Agent Theater</h3>
        <span className="text-[10px] text-cream-500 font-mono">
          Session: {truncateId(sessionId)}
        </span>
      </div>

      {/* Agent Metadata */}
      <div className="rounded-lg border border-charcoal-50/30 bg-charcoal-300 p-3">
        <div className="flex items-center gap-2 mb-3">
          <StatusDot
            status={agentStatusToDot(agent?.status)}
            pulse={agent?.status === "running"}
          />
          <span className="text-xs font-medium text-cream-200">
            {agent?.status ?? "unknown"}
          </span>
          {agent?.pid && (
            <Badge variant="muted" size="sm">PID {agent.pid}</Badge>
          )}
        </div>

        <div className="space-y-1.5 text-[11px]">
          {agent?.taskId && (
            <div className="flex items-center justify-between">
              <span className="text-cream-500">Task</span>
              <span className="font-mono text-cream-300">{truncateId(agent.taskId)}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-cream-500">Elapsed</span>
            <span className="font-mono text-cream-300">{elapsed || "--"}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-cream-500">Session</span>
            <span className="font-mono text-cream-300">{truncateId(sessionId, 12)}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button
          variant="danger"
          size="sm"
          onClick={() => void handleKill()}
          disabled={killing}
        >
          {killing ? "Killing..." : "Kill Agent"}
        </Button>
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-fennec-red-400">{error}</p>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Message Input */}
      <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Send message to agent..."
          className="flex-1 rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-2 text-sm text-cream-200 placeholder-cream-500/30 outline-none focus:border-teal-500/50 transition-colors"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={sending || !message.trim()}>
          {sending ? "..." : "Send"}
        </Button>
      </form>
    </div>
  );
}
