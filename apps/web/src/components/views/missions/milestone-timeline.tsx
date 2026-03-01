"use client";

import { useState } from "react";
import type { MissionMilestone, MilestoneStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import { relativeTime } from "@/lib/format";

type BadgeVariant = "default" | "red" | "teal" | "muted" | "outline";

const STATUS_ICON: Record<MilestoneStatus, string> = {
  pending: "\u25cb",     // circle outline (clock-like)
  executing: "\u25cf",   // filled circle (spinner-like)
  validating: "\u25d4",  // circle with upper right quadrant
  passed: "\u2713",      // check
  failed: "\u2717",      // x
};

const STATUS_CONFIG: Record<MilestoneStatus, { color: string; lineColor: string; variant: BadgeVariant }> = {
  pending: {
    color: "text-text-muted/50 bg-bg-surface border-border-default",
    lineColor: "bg-bg-sunken",
    variant: "muted",
  },
  executing: {
    color: "text-teal-300 bg-teal-900/40 border-teal-700/30 animate-pulse-dot",
    lineColor: "bg-teal-500/30",
    variant: "teal",
  },
  validating: {
    color: "text-text-secondary bg-bg-elevated border-border-default",
    lineColor: "bg-text-muted/20",
    variant: "outline",
  },
  passed: {
    color: "text-teal-300 bg-teal-900/40 border-teal-700/30",
    lineColor: "bg-teal-500/40",
    variant: "teal",
  },
  failed: {
    color: "text-fennec-red-300 bg-fennec-red-900/40 border-fennec-red-700/30",
    lineColor: "bg-fennec-red-500/40",
    variant: "red",
  },
};

interface MilestoneTimelineProps {
  milestones: MissionMilestone[];
}

export function MilestoneTimeline({ milestones }: MilestoneTimelineProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (milestones.length === 0) {
    return (
      <p className="text-xs text-text-muted">No milestones defined yet.</p>
    );
  }

  const sorted = [...milestones].sort((a, b) => a.index - b.index);

  return (
    <div className="relative flex flex-col">
      {sorted.map((milestone, i) => {
        const config = STATUS_CONFIG[milestone.status];
        const isLast = i === sorted.length - 1;
        const isExpanded = expandedId === milestone.id;
        const taskCount = milestone.taskIds?.length ?? 0;

        return (
          <div key={milestone.id} className="relative flex gap-3">
            {/* Vertical line */}
            {!isLast && (
              <div
                className={`absolute left-[13px] top-[28px] w-0.5 ${config.lineColor}`}
                style={{ height: "calc(100% - 4px)" }}
              />
            )}

            {/* Step circle */}
            <div
              className={`relative z-10 flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full border text-xs font-bold ${config.color}`}
            >
              {STATUS_ICON[milestone.status]}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 pb-5">
              <button
                className="flex w-full items-center gap-2 text-left group"
                onClick={() => setExpandedId(isExpanded ? null : milestone.id)}
              >
                <span className="text-sm font-medium text-text-primary truncate group-hover:text-text-primary transition-colors">
                  {milestone.title}
                </span>
                <Badge variant={config.variant} size="sm">
                  {milestone.status}
                </Badge>
                {taskCount > 0 && (
                  <span className="rounded-full bg-bg-elevated px-1.5 py-0.5 text-[10px] font-medium text-text-muted tabular-nums">
                    {taskCount} task{taskCount !== 1 ? "s" : ""}
                  </span>
                )}
              </button>

              {/* Timestamps */}
              <div className="mt-0.5 flex items-center gap-3 text-[10px] text-text-muted/50">
                {milestone.startedAt && (
                  <span>Started {relativeTime(milestone.startedAt)}</span>
                )}
                {milestone.completedAt && (
                  <span>Completed {relativeTime(milestone.completedAt)}</span>
                )}
              </div>

              {/* Expanded: task IDs */}
              {isExpanded && milestone.taskIds && milestone.taskIds.length > 0 && (
                <div className="mt-2 space-y-1 animate-fade-in">
                  {milestone.taskIds.map((taskId) => (
                    <div
                      key={taskId}
                      className="flex items-center gap-2 rounded-md bg-bg-surface/60 px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[11px] text-text-secondary">
                        {taskId.slice(0, 12)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Validation badge */}
              {milestone.validationResult && (
                <div className="mt-1.5">
                  <Badge
                    variant={milestone.validationResult.passed ? "teal" : "red"}
                    size="sm"
                  >
                    {milestone.validationResult.passed ? "Validation passed" : "Validation failed"}
                  </Badge>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
