"use client";

/* ─── Activity Indicators ─────────────────────────────── */

/** TaskStatusBadge — shows task execution state with appropriate color */
export function TaskStatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? { bg: "bg-bg-elevated", text: "text-text-muted", pulse: false };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${config.bg} ${config.text}`}
    >
      {config.pulse && (
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${config.dotColor ?? "bg-current"} animate-pulse-dot`} />
      )}
      {formatStatusLabel(status)}
    </span>
  );
}

/** AgentActivityDot — pulsing dot for live agent activity */
export function AgentActivityDot({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-block h-2 w-2 rounded-full ${
        active ? "bg-teal-400 animate-pulse-dot" : "bg-border-default"
      }`}
    />
  );
}

/** MilestoneStatusIcon — icon for milestone status in timeline */
export function MilestoneStatusIcon({ status }: { status: string }) {
  const cfg = MILESTONE_CONFIG[status] ?? { icon: "\u25cb", color: "text-text-muted", pulse: false };

  return (
    <span className={`inline-flex items-center justify-center h-5 w-5 text-sm ${cfg.color} ${cfg.pulse ? "animate-pulse-dot" : ""}`}>
      {cfg.icon}
    </span>
  );
}

/* ─── Internal config ─────────────────────────────────── */

interface StatusStyle {
  bg: string;
  text: string;
  pulse: boolean;
  dotColor?: string;
}

const STATUS_CONFIG: Record<string, StatusStyle> = {
  open: { bg: "bg-bg-elevated", text: "text-text-muted", pulse: false },
  assigned: { bg: "bg-bg-elevated", text: "text-text-secondary", pulse: false },
  in_progress: { bg: "bg-teal-900/50 border border-teal-700/30", text: "text-teal-300", pulse: true, dotColor: "bg-teal-400" },
  running: { bg: "bg-teal-900/50 border border-teal-700/30", text: "text-teal-300", pulse: true, dotColor: "bg-teal-400" },
  review: { bg: "bg-purple-900/50 border border-purple-700/30", text: "text-purple-300", pulse: false },
  validating: { bg: "bg-purple-900/50 border border-purple-700/30", text: "text-purple-300", pulse: true, dotColor: "bg-purple-400" },
  done: { bg: "bg-teal-900/40", text: "text-teal-400", pulse: false },
  completed: { bg: "bg-teal-900/40", text: "text-teal-400", pulse: false },
  closed: { bg: "bg-fennec-red-900/40", text: "text-fennec-red-400", pulse: false },
  failed: { bg: "bg-fennec-red-900/40 border border-fennec-red-700/30", text: "text-fennec-red-400", pulse: false },
  paused: { bg: "bg-text-muted/10 border border-text-muted/20", text: "text-text-secondary", pulse: false },
};

interface MilestoneStyle {
  icon: string;
  color: string;
  pulse: boolean;
}

const MILESTONE_CONFIG: Record<string, MilestoneStyle> = {
  pending: { icon: "\u25cb", color: "text-text-muted/50", pulse: false },       // ○
  executing: { icon: "\u25ce", color: "text-teal-400", pulse: true },           // ◎
  validating: { icon: "\u2b22", color: "text-purple-400", pulse: true },        // ⬢
  passed: { icon: "\u2713", color: "text-teal-400", pulse: false },             // ✓
  failed: { icon: "\u2717", color: "text-fennec-red-400", pulse: false },       // ✗
};

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
