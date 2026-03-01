"use client";

import type { MissionProgress as MissionProgressType } from "@/lib/types";

interface MissionProgressProps {
  progress: MissionProgressType;
}

export function MissionProgress({ progress }: MissionProgressProps) {
  const { totalTasks, completedTasks, failedTasks, originalTasks, followUpTasks } = progress;
  const percentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const remaining = totalTasks - completedTasks - failedTasks;

  // CSS-only circular progress
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex items-center gap-6">
      {/* Circular progress */}
      <div className="relative flex shrink-0 items-center justify-center">
        <svg width="88" height="88" className="-rotate-90">
          {/* Background circle */}
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-border-default"
          />
          {/* Progress circle */}
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className={failedTasks > 0 ? "text-fennec-red-400" : "text-teal-400"}
            style={{ transition: "stroke-dashoffset 0.5s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-text-primary tabular-nums">{percentage}%</span>
        </div>
      </div>

      {/* Stats */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-teal-400" />
          <span className="text-xs text-text-secondary">Completed</span>
          <span className="ml-auto font-mono text-xs text-text-primary tabular-nums">{completedTasks}</span>
        </div>
        {failedTasks > 0 && (
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-fennec-red-400" />
            <span className="text-xs text-text-secondary">Failed</span>
            <span className="ml-auto font-mono text-xs text-text-primary tabular-nums">{failedTasks}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-text-muted/40" />
          <span className="text-xs text-text-secondary">Remaining</span>
          <span className="ml-auto font-mono text-xs text-text-primary tabular-nums">{remaining}</span>
        </div>
        <div className="mt-1 border-t border-border-subtle pt-1.5">
          <div className="flex items-center gap-3 text-[10px] text-text-muted">
            <span>{originalTasks} original</span>
            {followUpTasks > 0 && (
              <span>+ {followUpTasks} follow-up</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
