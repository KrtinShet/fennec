"use client";

import type { AgentPresence } from "@/hooks/use-presence";

function formatElapsed(startedAt?: number): string {
  if (!startedAt) return "—";
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

interface AgentActivityProps {
  agents: AgentPresence[];
}

export function AgentActivity({ agents }: AgentActivityProps) {
  if (agents.length === 0) {
    return (
      <div className="px-3 py-2 text-[11px] text-text-muted">
        No active agents
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {agents.map((agent) => (
        <div
          key={agent.sessionId}
          className="flex items-center gap-2 px-3 py-1.5 text-[11px]"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-fennec-blue-400 animate-pulse" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="truncate text-text-secondary">
              {agent.taskId ? `Task ${agent.taskId.slice(0, 8)}` : "Agent"}
            </span>
            <span className="text-text-muted">
              {agent.status ?? "running"} &middot; {formatElapsed(agent.startedAt)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
