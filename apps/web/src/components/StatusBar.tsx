import { usePolling } from "../hooks/use-polling.js";
import { useAgents } from "../hooks/useDaemon.js";
import { usePanelState } from "../hooks/usePanelState.js";
import { api } from "../lib/api.js";
import { formatUptime } from "../lib/format.js";
import { StatusDot } from "./ui/index.js";

export function StatusBar({ connected }: { connected: boolean }) {
  const { data: health } = usePolling(() => api.health(), 10_000);
  const { agents } = useAgents();
  const { openPanel } = usePanelState();

  const agentList = agents ?? [];

  return (
    <div className="flex h-7 items-center gap-3 border-t border-charcoal-50/15 bg-charcoal-500 px-3 text-[11px]">
      {/* Connection status */}
      <span className="flex items-center gap-1.5">
        <span
          className={`inline-block h-[6px] w-[6px] rounded-full ${
            connected ? "bg-teal-400 animate-pulse-dot" : "bg-fennec-red-400"
          }`}
        />
        <span className={connected ? "text-teal-400" : "text-fennec-red-400"}>
          {connected ? "Live" : "Offline"}
        </span>
      </span>

      <span className="h-3 w-px bg-charcoal-50/30" />

      {/* Agent count */}
      <span className="flex items-center gap-1.5 text-cream-500">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" rx="1" />
        </svg>
        <span className="tabular-nums">{health?.activeAgents ?? 0} agents</span>
      </span>

      {/* Mini agent strip */}
      {agentList.length > 0 && (
        <div className="flex items-center gap-2 border-l border-charcoal-50/20 pl-3">
          {agentList.slice(0, 3).map((agent) => (
            <button
              key={agent.sessionId}
              onClick={() => openPanel({ type: "agent-theater", sessionId: agent.sessionId })}
              className="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px] transition-colors hover:bg-charcoal-300"
            >
              <StatusDot status="active" pulse size="sm" />
              <span className="font-mono text-cream-400">{agent.sessionId.slice(0, 4)}</span>
              <span className="font-mono text-cream-500/50">{formatUptime(agent.startedAt ?? Date.now())}</span>
            </button>
          ))}
          {agentList.length > 3 && (
            <span className="font-mono text-[10px] text-cream-500/40">+{agentList.length - 3}</span>
          )}
        </div>
      )}

      <span className="h-3 w-px bg-charcoal-50/30" />

      {/* Uptime */}
      {health && (
        <span className="text-cream-500/60 tabular-nums">
          PID {health.pid} &middot; up {formatUptimeSeconds(health.uptime)}
        </span>
      )}

      {/* Version */}
      <span className="ml-auto text-cream-500/40 font-mono">fennec v0.1.0</span>
    </div>
  );
}

function formatUptimeSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
