import { useState, useRef, useEffect } from "react";
import type { Task, TaskStatus } from "../lib/types.js";
import { Badge, Button } from "./ui/index.js";
import { api } from "../lib/api.js";

/* ─── Priority left-border colors ──────────────────────── */

const PRIORITY_BORDER: Record<string, string> = {
  high: "border-l-fennec-red-500",
  medium: "border-l-teal-500",
  low: "border-l-charcoal-50",
};

/* ─── Priority badge variants ──────────────────────────── */

const PRIORITY_BADGE_VARIANT: Record<string, "red" | "teal" | "muted"> = {
  high: "red",
  medium: "teal",
  low: "muted",
};

/* ─── Workflow badge variants ──────────────────────────── */

const WORKFLOW_BADGE: Record<string, { label: string; variant: "outline" | "teal" }> = {
  full: { label: "Full", variant: "teal" },
  light: { label: "Light", variant: "outline" },
};

/* ─── Status progression ───────────────────────────────── */

const STATUS_ORDER: TaskStatus[] = ["open", "assigned", "in_progress", "review", "done"];

function nextStatus(current: TaskStatus): TaskStatus | null {
  const idx = STATUS_ORDER.indexOf(current);
  if (idx < 0 || idx >= STATUS_ORDER.length - 1) return null;
  return STATUS_ORDER[idx + 1] ?? null;
}

/* ─── Relative time helper ─────────────────────────────── */

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

/* ─── TaskCard ─────────────────────────────────────────── */

interface TaskCardProps {
  task: Task;
  onUpdate?: () => void;
}

export function TaskCard({ task, onUpdate }: TaskCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!expanded) return;
    function handleClick(e: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [expanded]);

  const borderColor = PRIORITY_BORDER[task.priority] ?? "border-l-charcoal-50";
  const priorityVariant = PRIORITY_BADGE_VARIANT[task.priority] ?? "muted";
  const workflowLabel = WORKFLOW_BADGE[task.workflowType]?.label ?? "Light";
  const workflowVariant = WORKFLOW_BADGE[task.workflowType]?.variant ?? "outline";
  const next = nextStatus(task.status);

  async function handleAdvance() {
    if (!next || advancing) return;
    setAdvancing(true);
    try {
      await api.tasks.update(task.id, { status: next });
      onUpdate?.();
    } catch {
      // silently fail — polling will catch up
    } finally {
      setAdvancing(false);
    }
  }

  async function handleClose() {
    if (advancing) return;
    setAdvancing(true);
    try {
      await api.tasks.update(task.id, { status: "done" });
      onUpdate?.();
    } catch {
      // silently fail
    } finally {
      setAdvancing(false);
    }
  }

  return (
    <div
      ref={cardRef}
      onClick={() => setExpanded((prev) => !prev)}
      className={`
        group cursor-pointer rounded-lg border border-charcoal-50/30 border-l-2
        bg-charcoal-200 p-3 transition-all duration-200
        hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30 hover:border-charcoal-50/50
        ${borderColor}
        ${expanded ? "ring-1 ring-teal-500/20" : ""}
      `}
    >
      {/* Title (max 2 lines) */}
      <p className="text-sm leading-snug text-cream-100 line-clamp-2">{task.title}</p>

      {/* Description preview (1 line, only when collapsed) */}
      {!expanded && task.description && (
        <p className="mt-1 text-xs text-cream-500 line-clamp-1">{task.description}</p>
      )}

      {/* Bottom row: badges + time */}
      <div className="mt-2 flex items-center gap-1.5">
        <Badge variant={priorityVariant} size="sm">
          {task.priority}
        </Badge>
        <Badge variant={workflowVariant} size="sm">
          {workflowLabel}
        </Badge>
        <span className="ml-auto text-[10px] text-cream-500 tabular-nums">
          {relativeTime(task.updatedAt)}
        </span>
      </div>

      {/* Expanded section */}
      {expanded && (
        <div
          className="mt-3 space-y-2.5 border-t border-charcoal-50/20 pt-3 animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Full description */}
          {task.description && (
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Description
              </span>
              <p className="mt-0.5 text-xs leading-relaxed text-cream-300">{task.description}</p>
            </div>
          )}

          {/* Acceptance criteria */}
          {task.acceptanceCriteria && (
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Acceptance Criteria
              </span>
              <p className="mt-0.5 text-xs leading-relaxed text-cream-300 whitespace-pre-line">
                {task.acceptanceCriteria}
              </p>
            </div>
          )}

          {/* Status + Assigned */}
          <div className="flex items-center gap-3">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Status
              </span>
              <div className="mt-0.5">
                <Badge variant="teal" size="sm" dot>
                  {task.status.replace("_", " ")}
                </Badge>
              </div>
            </div>
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Assigned
              </span>
              <p className="mt-0.5 text-xs text-cream-300">
                {task.assignedTo ?? "Unassigned"}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-1">
            {next && (
              <Button
                variant="secondary"
                size="sm"
                disabled={advancing}
                onClick={handleAdvance}
              >
                {advancing ? "..." : `Advance to ${next.replace("_", " ")}`}
              </Button>
            )}
            {task.status !== "done" && (
              <Button
                variant="ghost"
                size="sm"
                disabled={advancing}
                onClick={handleClose}
              >
                Close
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
