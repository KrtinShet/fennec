"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAgents } from "@/hooks/use-queries";
import { useDaemonEvents } from "@/hooks/use-daemon-events";
import { usePanelState } from "@/hooks/use-panel";
import { Button, Badge, StatusDot } from "@/components/ui";
import type { DaemonEvent } from "@/lib/types";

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

interface EventLogEntry {
  id: number;
  type: string;
  message: string;
  ts: number;
  variant: "info" | "warning" | "success" | "error";
}

let entryIdCounter = 0;

function eventToLogEntry(event: DaemonEvent): EventLogEntry | null {
  const data = event.data;
  const type = event.event;

  switch (type) {
    case "task.executing":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["stage"] === "string" ? data["stage"] : "Executing...",
        ts: event.ts,
        variant: "info",
      };
    case "agent.spawned":
      return {
        id: ++entryIdCounter,
        type,
        message: "Agent spawned",
        ts: event.ts,
        variant: "info",
      };
    case "agent.stuck":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["reason"] === "string" ? data["reason"] : "Agent appears stuck",
        ts: event.ts,
        variant: "warning",
      };
    case "task.retrying":
      return {
        id: ++entryIdCounter,
        type,
        message: `Retrying (attempt ${String(data["attempt"] ?? "?")})`,
        ts: event.ts,
        variant: "warning",
      };
    case "agent.completed":
      return {
        id: ++entryIdCounter,
        type,
        message: "Agent completed",
        ts: event.ts,
        variant: "success",
      };
    case "task.completed":
      return {
        id: ++entryIdCounter,
        type,
        message: `Task completed${data["prUrl"] ? ` — PR: ${String(data["prUrl"])}` : ""}`,
        ts: event.ts,
        variant: "success",
      };
    case "task.failed":
      return {
        id: ++entryIdCounter,
        type,
        message: typeof data["error"] === "string" ? data["error"] : "Task failed",
        ts: event.ts,
        variant: "error",
      };
    case "task.assigned":
      return {
        id: ++entryIdCounter,
        type,
        message: "Task assigned to agent",
        ts: event.ts,
        variant: "info",
      };
    case "pr.created":
      return {
        id: ++entryIdCounter,
        type,
        message: `PR created${typeof data["pr"] === "object" && data["pr"] && "url" in data["pr"] ? `: ${String((data["pr"] as Record<string, unknown>)["url"])}` : ""}`,
        ts: event.ts,
        variant: "success",
      };
    default:
      return null;
  }
}

const LOG_VARIANT_STYLES: Record<EventLogEntry["variant"], string> = {
  info: "text-cream-400",
  warning: "text-yellow-400",
  success: "text-teal-400",
  error: "text-fennec-red-400",
};

const LOG_VARIANT_DOT: Record<EventLogEntry["variant"], string> = {
  info: "bg-cream-500/40",
  warning: "bg-yellow-400",
  success: "bg-teal-400",
  error: "bg-fennec-red-400",
};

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
  const [eventLog, setEventLog] = useState<EventLogEntry[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);

  const agent = useMemo(
    () => agents?.find((a) => a.sessionId === sessionId),
    [agents, sessionId],
  );

  // Subscribe to live events filtered by this agent's session/task
  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (!sessionId) return;
      const data = event.data;

      // Match events related to this agent by sessionId or taskId
      const matchesSession =
        data["sessionId"] === sessionId ||
        (typeof data["session"] === "object" && data["session"] !== null && (data["session"] as Record<string, unknown>)["sessionId"] === sessionId) ||
        (typeof data["handle"] === "object" && data["handle"] !== null && (data["handle"] as Record<string, unknown>)["sessionId"] === sessionId) ||
        data["agentSessionId"] === sessionId;

      // Also match by taskId if the agent has one
      const agentTaskId = agent?.taskId;
      const matchesTask =
        agentTaskId && (data["taskId"] === agentTaskId);

      if (!matchesSession && !matchesTask) return;

      const entry = eventToLogEntry(event);
      if (entry) {
        setEventLog((prev) => [...prev.slice(-99), entry]);
      }
    },
    [sessionId, agent?.taskId],
  );

  useDaemonEvents(handleEvent);

  // Auto-scroll log to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [eventLog.length]);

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

      {/* Live Event Log */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500/50">
            Live Activity
          </span>
          {eventLog.length > 0 && (
            <button
              onClick={() => setEventLog([])}
              className="text-[10px] text-cream-500/40 hover:text-cream-500/60 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-charcoal-50/20 bg-charcoal-400/50 p-2">
          {eventLog.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <span className="text-[11px] text-cream-500/30">
                Waiting for events...
              </span>
            </div>
          ) : (
            <div className="space-y-1">
              {eventLog.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 py-0.5"
                >
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${LOG_VARIANT_DOT[entry.variant]}`} />
                  <div className="min-w-0 flex-1">
                    <span className={`text-[11px] font-mono ${LOG_VARIANT_STYLES[entry.variant]}`}>
                      {entry.message}
                    </span>
                  </div>
                  <span className="shrink-0 text-[9px] font-mono text-cream-500/30 tabular-nums">
                    {new Date(entry.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      </div>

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
