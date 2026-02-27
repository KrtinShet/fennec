"use client";

import { Badge } from "@/components/ui/badge";

export function TaskDetailPanel(props: Record<string, unknown>) {
  const taskId = props.taskId as string | undefined;
  const title = props.title as string | undefined;
  const status = props.status as string | undefined;
  const priority = props.priority as string | undefined;
  const description = props.description as string | undefined;

  return (
    <div className="flex flex-col gap-4 p-5">
      <div>
        <h3 className="text-sm font-semibold text-cream-100">{title ?? "Task Detail"}</h3>
        {taskId && <span className="text-[10px] text-cream-500 font-mono">#{taskId}</span>}
      </div>
      <div className="flex items-center gap-2">
        {status && <Badge variant="outline">{status}</Badge>}
        {priority && <Badge variant="outline">{priority}</Badge>}
      </div>
      {description && (
        <p className="text-xs text-cream-400 leading-relaxed">{description}</p>
      )}
      {!taskId && (
        <div className="flex items-center justify-center py-12 text-sm text-cream-500">
          No task selected
        </div>
      )}
    </div>
  );
}
