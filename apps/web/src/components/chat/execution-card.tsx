"use client";

interface ExecutionStartCardProps {
  taskId: string;
  taskTitle?: string;
}

export function ExecutionStartCard({ taskId, taskTitle }: ExecutionStartCardProps) {
  return (
    <div className="my-2 flex items-center gap-3 rounded-lg border border-teal-500/20 bg-teal-900/10 px-4 py-3 animate-fade-in">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-500/15">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="text-teal-400">
          <polygon points="5 3 19 12 5 21 5 3" />
        </svg>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-teal-300">
          Building {taskTitle ?? "Task"}
        </p>
        <p className="text-[10px] text-text-muted font-mono truncate">
          {taskId}
        </p>
      </div>
    </div>
  );
}

interface ExecutionCompleteCardProps {
  taskId: string;
  taskTitle?: string;
  summary: string;
  success: boolean;
}

export function ExecutionCompleteCard({ taskTitle, summary, success }: ExecutionCompleteCardProps) {
  return (
    <div className={`my-2 rounded-lg border px-4 py-3 animate-fade-in ${
      success
        ? "border-teal-500/20 bg-teal-900/10"
        : "border-fennec-red-500/20 bg-fennec-red-900/10"
    }`}>
      <div className="flex items-center gap-2">
        {success ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-teal-400">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fennec-red-400">
            <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
          </svg>
        )}
        <span className={`text-xs font-medium ${success ? "text-teal-300" : "text-fennec-red-300"}`}>
          {success ? "Task completed" : "Task failed"}
          {taskTitle ? `: ${taskTitle}` : ""}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] text-text-secondary">
        {summary}
      </p>
    </div>
  );
}
