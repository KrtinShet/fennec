import { useCallback, useState } from "react";
import { useAgents } from "../hooks/useDaemon.js";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import { api } from "../lib/api.js";
import type { AgentHandle, DaemonEvent } from "../lib/types.js";

type AgentStatus = "active" | "idle" | "stuck" | "completed" | "errored";

interface AgentInfo {
  handle: AgentHandle;
  taskId?: string;
  status: AgentStatus;
  startedAt: number;
  messages: string[];
}

const STATUS_STYLES: Record<AgentStatus, { dot: string; text: string }> = {
  active: { dot: "bg-emerald-500 animate-pulse", text: "text-emerald-400" },
  idle: { dot: "bg-amber-500", text: "text-amber-400" },
  stuck: { dot: "bg-red-500 animate-pulse", text: "text-red-400" },
  completed: { dot: "bg-zinc-500", text: "text-zinc-400" },
  errored: { dot: "bg-red-600", text: "text-red-500" },
};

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

const MAX_MESSAGES_PER_AGENT = 50;

export function AgentView() {
  const { agents, error, loading, refetch } = useAgents();
  const [agentInfo, setAgentInfo] = useState<Map<string, AgentInfo>>(new Map());
  const [killing, setKilling] = useState<Set<string>>(new Set());
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);

  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (!event.event.startsWith("agent.")) return;

      setAgentInfo((prev) => {
        const next = new Map(prev);

        if (event.event === "agent.spawned") {
          const handle = event.data["handle"] as AgentHandle | undefined;
          const session = event.data["session"] as Record<string, unknown> | undefined;
          if (handle) {
            next.set(handle.sessionId, {
              handle,
              taskId: session?.["taskId"] as string | undefined,
              status: "active",
              startedAt: event.ts,
              messages: [],
            });
          }
        }

        if (event.event === "agent.completed") {
          const handle = event.data["handle"] as AgentHandle | undefined;
          if (handle) {
            const existing = next.get(handle.sessionId);
            if (existing) {
              next.set(handle.sessionId, { ...existing, status: "completed" });
            }
          }
        }

        if (event.event === "agent.stuck") {
          const handle = event.data["handle"] as AgentHandle | undefined;
          if (handle) {
            const existing = next.get(handle.sessionId);
            if (existing) {
              next.set(handle.sessionId, { ...existing, status: "stuck" });
            }
          }
        }

        if (event.event === "agent.message") {
          const handle = event.data["handle"] as AgentHandle | undefined;
          const message = event.data["message"] as string | undefined;
          if (handle && message) {
            const existing = next.get(handle.sessionId);
            if (existing) {
              const messages = [...existing.messages, message];
              next.set(handle.sessionId, {
                ...existing,
                messages:
                  messages.length > MAX_MESSAGES_PER_AGENT
                    ? messages.slice(-MAX_MESSAGES_PER_AGENT)
                    : messages,
              });
            }
          }
        }

        return next;
      });

      // Trigger a refetch of agents list on spawn/complete events
      if (event.event === "agent.spawned" || event.event === "agent.completed") {
        void refetch();
      }
    },
    [refetch],
  );

  useDaemonEvents(handleEvent);

  const handleKill = async (sessionId: string) => {
    setKilling((prev) => new Set(prev).add(sessionId));
    try {
      await api.agents.kill(sessionId);
      void refetch();
    } catch {
      // Error will show through refetch
    } finally {
      setKilling((prev) => {
        const next = new Set(prev);
        next.delete(sessionId);
        return next;
      });
    }
  };

  if (loading && !agents) {
    return (
      <div className="flex flex-1 items-center justify-center text-zinc-500">
        Loading agents...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <p className="text-sm text-red-400">Failed to load agents</p>
        <p className="text-xs text-zinc-500">{error}</p>
      </div>
    );
  }

  const agentList = agents ?? [];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-2">
        <span className="text-xs text-zinc-500">
          {agentList.length} active agent{agentList.length !== 1 ? "s" : ""}
        </span>
        <button
          onClick={() => void refetch()}
          className="rounded bg-zinc-800 px-2 py-1 text-xs text-zinc-400 hover:text-zinc-200"
        >
          Refresh
        </button>
      </div>

      {agentList.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <p className="text-sm text-zinc-500">No active agents</p>
            <p className="mt-1 text-xs text-zinc-600">
              Agents will appear here when tasks are assigned
            </p>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-3">
            {agentList.map((handle) => {
              const info = agentInfo.get(handle.sessionId);
              const status: AgentStatus = info?.status ?? "active";
              const style = STATUS_STYLES[status];
              const isExpanded = expandedAgent === handle.sessionId;
              const isKilling = killing.has(handle.sessionId);

              return (
                <div
                  key={handle.sessionId}
                  className="rounded-lg border border-zinc-800 bg-zinc-900"
                >
                  {/* Agent header */}
                  <div
                    onClick={() =>
                      setExpandedAgent(isExpanded ? null : handle.sessionId)
                    }
                    className="flex cursor-pointer items-center gap-3 px-4 py-3"
                  >
                    {/* Status dot */}
                    <span
                      className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`}
                    />

                    {/* Session info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono text-xs text-zinc-200">
                          {handle.sessionId.slice(0, 8)}
                        </span>
                        <span
                          className={`text-[10px] font-medium uppercase tracking-wider ${style.text}`}
                        >
                          {status}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-3 text-[11px] text-zinc-500">
                        {handle.pid && <span>PID {handle.pid}</span>}
                        {info?.taskId && (
                          <span>
                            Task {info.taskId.slice(0, 8)}
                          </span>
                        )}
                        {info?.startedAt && (
                          <span>{formatUptime(info.startedAt)}</span>
                        )}
                      </div>
                    </div>

                    {/* Kill button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleKill(handle.sessionId);
                      }}
                      disabled={isKilling}
                      className={`shrink-0 rounded px-2.5 py-1 text-xs transition-colors ${
                        isKilling
                          ? "bg-zinc-800 text-zinc-600"
                          : "bg-red-950/50 text-red-400 hover:bg-red-900/50"
                      }`}
                    >
                      {isKilling ? "Killing..." : "Kill"}
                    </button>

                    {/* Expand chevron */}
                    <svg
                      className={`h-4 w-4 shrink-0 text-zinc-600 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m19.5 8.25-7.5 7.5-7.5-7.5"
                      />
                    </svg>
                  </div>

                  {/* Expanded: streaming output */}
                  {isExpanded && (
                    <div className="border-t border-zinc-800">
                      <div className="max-h-64 overflow-y-auto bg-zinc-950 p-3">
                        {(!info || info.messages.length === 0) ? (
                          <p className="font-mono text-[11px] text-zinc-600">
                            No output captured yet. Agent messages will stream
                            here in real-time.
                          </p>
                        ) : (
                          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-zinc-400">
                            {info.messages.join("\n")}
                          </pre>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
