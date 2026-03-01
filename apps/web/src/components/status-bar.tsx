"use client";

import { useHealth, useAgents, useTasks, useCostSummary } from "@/hooks/use-queries";
import { useTheme } from "@/hooks/use-theme";
import { StatusDot } from "@/components/ui/status-dot";
import { formatUsd } from "@/lib/format";

function formatUptimeSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function StatusBar({ connected }: { connected: boolean }) {
  const { data: health } = useHealth();
  const { data: agents } = useAgents();
  const { data: tasks } = useTasks();
  const { data: costSummary } = useCostSummary();

  const { theme, setTheme } = useTheme();
  const agentList = agents ?? [];
  const pendingCount = (tasks ?? []).filter(
    (t) => t.status === "open" || t.status === "assigned",
  ).length;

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
            <span
              key={agent.sessionId}
              className="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px]"
            >
              <StatusDot status="active" pulse size="sm" />
              <span className="font-mono text-cream-400">{agent.sessionId.slice(0, 4)}</span>
            </span>
          ))}
          {agentList.length > 3 && (
            <span className="font-mono text-[10px] text-cream-500/40">+{agentList.length - 3}</span>
          )}
        </div>
      )}

      <span className="h-3 w-px bg-charcoal-50/30" />

      {/* Pending tasks */}
      <span className="flex items-center gap-1.5 text-cream-500">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
        <span className="tabular-nums font-mono">
          {pendingCount} pending
        </span>
      </span>

      <span className="h-3 w-px bg-charcoal-50/30" />

      {/* Total cost */}
      <span className="flex items-center gap-1.5 text-cream-500">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
        <span className="tabular-nums font-mono">
          {formatUsd(costSummary?.totalCost ?? 0)}
        </span>
      </span>

      <span className="h-3 w-px bg-charcoal-50/30" />

      {/* Uptime */}
      {health && (
        <span className="text-cream-500/60 tabular-nums">
          PID {health.pid} &middot; up {formatUptimeSeconds(health.uptime)}
        </span>
      )}

      {/* Right side: theme toggle + Cmd+K hint + version */}
      <div className="ml-auto flex items-center gap-3">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="flex items-center justify-center rounded p-0.5 text-cream-500/60 transition-colors hover:text-cream-200"
        >
          {theme === "dark" ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          )}
        </button>
        <kbd className="flex items-center gap-0.5 rounded bg-charcoal-300 px-1.5 py-0.5 font-mono text-[10px] text-cream-500/60 border border-charcoal-50/20">
          <span className="text-[10px]">&#8984;</span>K
        </kbd>
        <span className="text-cream-500/40 font-mono">fennec v0.1.0</span>
      </div>
    </div>
  );
}
