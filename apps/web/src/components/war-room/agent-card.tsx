"use client";

import { useMemo } from "react";
import { Card, ProgressBar, StatusDot } from "@/components/ui";
import type { AgentHandle } from "@/lib/types";
import { formatUsd } from "@/lib/format";

/* ─── Types ────────────────────────────────────────────── */

export interface ToolCallEntry {
  name: string;
  durationMs: number | null;
  status: "ok" | "error" | "running";
  timestamp: number;
}

export interface AgentCardData {
  agent: AgentHandle;
  taskTitle: string | undefined;
  role: string;
  toolCalls: ToolCallEntry[];
  cost: number;
  model: string | undefined;
}

/* ─── Helpers ──────────────────────────────────────────── */

const MAX_AGENT_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes estimate

function estimateProgress(startedAt: number | undefined): number {
  if (!startedAt) return 0;
  const elapsed = Date.now() - startedAt;
  // Asymptotic progress: approaches 95% but never reaches 100%
  return Math.min(95, Math.floor((elapsed / MAX_AGENT_TIMEOUT_MS) * 100));
}

function formatElapsed(startedAt: number | undefined): string {
  if (!startedAt) return "--:--";
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "...";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const ROLE_COLORS: Record<string, string> = {
  worker: "bg-teal-500/15 text-teal-400 border-teal-500/20",
  scout: "bg-blue-500/15 text-blue-400 border-blue-500/20",
  verifier: "bg-purple-500/15 text-purple-400 border-purple-500/20",
  remediation: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  chat: "bg-text-muted/15 text-text-secondary border-border-default",
};

const TOOL_STATUS_ICON: Record<string, string> = {
  ok: "text-teal-400",
  error: "text-fennec-red-400",
  running: "text-amber-400 animate-pulse-dot",
};

/* ─── Component ────────────────────────────────────────── */

interface AgentCardProps {
  data: AgentCardData;
  onClick?: () => void;
}

export function AgentCard({ data, onClick }: AgentCardProps) {
  const { agent, taskTitle, role, toolCalls, cost, model } = data;
  const progress = useMemo(() => estimateProgress(agent.startedAt), [agent.startedAt]);
  const elapsed = formatElapsed(agent.startedAt);
  const recentTools = toolCalls.slice(-5).reverse();
  const roleColor = ROLE_COLORS[role] ?? ROLE_COLORS["worker"]!;

  return (
    <Card
      className="flex flex-col gap-3 px-4 py-3.5 cursor-pointer hover:border-teal-500/30 transition-all duration-200"
      onClick={onClick}
    >
      {/* Header: role + session id */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StatusDot status="active" pulse />
          <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${roleColor}`}>
            {role}
          </span>
          <span className="font-mono text-[11px] text-text-muted truncate">
            {agent.sessionId.slice(0, 10)}
          </span>
        </div>
        {agent.pid && (
          <span className="font-mono text-[10px] text-text-muted/40 shrink-0">
            PID {agent.pid}
          </span>
        )}
      </div>

      {/* Task title */}
      {taskTitle ? (
        <p className="text-xs font-medium text-text-primary truncate">{taskTitle}</p>
      ) : (
        <p className="text-xs text-text-muted/50 italic">No linked task</p>
      )}

      {/* Progress bar */}
      <ProgressBar value={progress} color="teal" />

      {/* Recent tool calls */}
      {recentTools.length > 0 && (
        <div className="space-y-0.5">
          {recentTools.map((tc, i) => (
            <div
              key={`${tc.name}-${tc.timestamp}-${i}`}
              className="flex items-center gap-2 font-mono text-[11px]"
            >
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${TOOL_STATUS_ICON[tc.status] ?? ""}`} />
              <span className="text-text-secondary truncate">{tc.name}</span>
              <span className="ml-auto text-text-muted/50 tabular-nums shrink-0">
                {formatDuration(tc.durationMs)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Footer: cost + elapsed + model */}
      <div className="flex items-center justify-between text-[11px] text-text-muted/60 border-t border-border-subtle pt-2">
        <span className="font-mono tabular-nums">{formatUsd(cost)}</span>
        <span className="font-mono tabular-nums">{elapsed}</span>
        {model && <span className="truncate max-w-[80px]">{model}</span>}
      </div>
    </Card>
  );
}
