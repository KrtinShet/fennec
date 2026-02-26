import { useState } from "react";
import type { AgentHandle, Task } from "../lib/types.js";
import { relativeTime, formatUptime } from "../lib/format.js";
import { Button, StatusDot } from "./ui/index.js";

/* ─── Priority indicator ───────────────────────────────── */

const PRIORITY_COLOR: Record<string, string> = {
  high: "text-fennec-red-400",
  medium: "text-cream-400",
  low: "text-charcoal-50",
};

const PRIORITY_ICON: Record<string, string> = {
  high: "!!!",
  medium: "!!",
  low: "!",
};

/* ─── Left border per state ────────────────────────────── */

function leftBorderClass(task: Task, agent?: AgentHandle | null): string {
  if (agent) return "border-l-2 border-l-teal-500/60";
  if (task.status === "review") return "border-l-2 border-l-fennec-red-400/60";
  return "border-l-2 border-l-transparent";
}

/* ─── LiveTaskCard ─────────────────────────────────────── */

interface LiveTaskCardProps {
  task: Task;
  agent?: AgentHandle | null;
  agentMessage?: string;
  onTaskClick: (taskId: string) => void;
  onExecute?: (taskId: string) => void;
  onViewAgent?: (sessionId: string) => void;
}

export function LiveTaskCard({
  task,
  agent,
  agentMessage,
  onTaskClick,
  onExecute,
  onViewAgent,
}: LiveTaskCardProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={() => onTaskClick(task.id)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`
        group cursor-pointer rounded-md px-3 py-2.5
        bg-charcoal-200/60 hover:bg-charcoal-200 transition-colors duration-100
        ${leftBorderClass(task, agent)}
      `}
    >
      {/* Row 1: priority + title */}
      <div className="flex items-start gap-2">
        <span className={`mt-0.5 font-mono text-[10px] font-bold leading-none select-none ${PRIORITY_COLOR[task.priority] ?? "text-charcoal-50"}`}>
          {PRIORITY_ICON[task.priority] ?? "!"}
        </span>
        <p className="flex-1 text-[13px] leading-snug font-medium text-cream-100 line-clamp-2">
          {task.title}
        </p>
        <span className="shrink-0 font-mono text-[10px] text-cream-500/40 tabular-nums">
          {relativeTime(task.updatedAt)}
        </span>
      </div>

      {/* Row 2: description preview */}
      {task.description && (
        <p className="mt-1 ml-5 text-xs text-cream-500/70 line-clamp-1">{task.description}</p>
      )}

      {/* Row 3: inline agent progress */}
      {agent && (
        <div className="mt-2 ml-5 flex items-center gap-2 text-[11px]">
          <StatusDot status="active" pulse />
          <span className="font-mono text-teal-300">{agent.sessionId.slice(0, 8)}</span>
          {agent.startedAt && (
            <span className="font-mono text-cream-500/50">{formatUptime(agent.startedAt)}</span>
          )}
          {agentMessage && (
            <span className="text-cream-500/60 truncate max-w-[200px]">
              {agentMessage.slice(0, 50)}
            </span>
          )}
        </div>
      )}

      {/* Row 4: quick actions on hover */}
      {hovered && (
        <div className="mt-2 ml-5 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {task.status === "open" && onExecute && (
            <Button variant="secondary" size="sm" onClick={() => onExecute(task.id)}>
              Execute
            </Button>
          )}
          {(task.status === "in_progress" || task.status === "assigned") && agent && onViewAgent && (
            <Button variant="secondary" size="sm" onClick={() => onViewAgent(agent.sessionId)}>
              View Agent
            </Button>
          )}
          {task.status === "review" && (
            <Button variant="danger" size="sm" onClick={() => onTaskClick(task.id)}>
              Review
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
