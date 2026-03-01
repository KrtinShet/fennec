"use client";

import { useEffect, useState } from "react";
import type { ExecutionInfo } from "@/hooks/use-chat-stream";

interface ExecutionBannerProps {
  execution: ExecutionInfo;
  onKill?: () => void;
  onRestart?: () => void;
}

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

export function ExecutionBanner({ execution, onKill, onRestart }: ExecutionBannerProps) {
  const [elapsed, setElapsed] = useState(execution.elapsed);

  // Tick elapsed time every second while running
  useEffect(() => {
    if (execution.state !== "running") {
      setElapsed(execution.elapsed);
      return;
    }
    setElapsed(execution.elapsed);
    const interval = setInterval(() => {
      setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [execution.state, execution.elapsed]);

  const isRunning = execution.state === "running";
  const isComplete = execution.state === "completed";

  return (
    <div className={`flex items-center gap-3 border-b px-4 py-2 text-xs ${
      isComplete
        ? "border-teal-500/20 bg-teal-900/10"
        : "border-border-subtle bg-bg-surface/50"
    }`}>
      {/* Status indicator */}
      {isRunning && (
        <span className="h-2 w-2 shrink-0 rounded-full bg-teal-400 animate-pulse-dot" />
      )}
      {isComplete && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-teal-400">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
      {execution.state === "error" && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fennec-red-400">
          <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      )}

      {/* Task label */}
      <div className="flex flex-1 items-center gap-2 min-w-0">
        <span className="shrink-0 rounded bg-bg-surface px-1.5 py-0.5 font-mono text-[10px] text-text-secondary">
          EXEC
        </span>
        <span className="truncate text-text-secondary">
          {execution.taskTitle ?? execution.taskId}
        </span>
      </div>

      {/* Elapsed time */}
      <span className="shrink-0 font-mono text-text-muted">
        {formatElapsed(elapsed)}
      </span>

      {/* Actions */}
      {isRunning && onKill && (
        <button
          onClick={onKill}
          className="shrink-0 rounded border border-fennec-red-500/30 px-2 py-0.5 text-[10px] font-medium text-fennec-red-400 transition-colors hover:bg-fennec-red-500/10 hover:text-fennec-red-300"
        >
          Stop
        </button>
      )}
      {isComplete && onRestart && (
        <button
          onClick={onRestart}
          className="shrink-0 rounded border border-teal-500/30 px-2 py-0.5 text-[10px] font-medium text-teal-400 transition-colors hover:bg-teal-500/10 hover:text-teal-300"
        >
          Restart
        </button>
      )}
    </div>
  );
}
