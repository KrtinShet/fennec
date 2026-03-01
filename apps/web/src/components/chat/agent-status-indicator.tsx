"use client";

import type { ActivityState } from "@/lib/types";

interface AgentStatusIndicatorProps {
  state: ActivityState;
  compact?: boolean;
}

const stateConfig: Record<ActivityState, { color: string; label: string; pulse: boolean }> = {
  active: { color: "bg-teal-400", label: "Active", pulse: true },
  idle: { color: "bg-text-muted/60", label: "Idle", pulse: false },
  stuck: { color: "bg-amber-400", label: "Stuck", pulse: true },
  exited: { color: "bg-text-muted/30", label: "Exited", pulse: false },
};

export function AgentStatusIndicator({ state, compact = false }: AgentStatusIndicatorProps) {
  const config = stateConfig[state];

  if (compact) {
    return (
      <span
        className={`inline-block h-2 w-2 rounded-full ${config.color} ${config.pulse ? "animate-pulse-dot" : ""}`}
        title={`Agent ${config.label}`}
      />
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${config.color} ${config.pulse ? "animate-pulse-dot" : ""}`} />
      <span className={`text-[10px] font-medium ${
        state === "active" ? "text-teal-400" :
        state === "stuck" ? "text-amber-400" :
        "text-text-muted"
      }`}>
        {config.label}
      </span>
    </span>
  );
}
