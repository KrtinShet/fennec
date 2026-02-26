import type { Task } from "../lib/types.js";

const PRIORITY_STYLES: Record<string, string> = {
  high: "border-l-red-500",
  medium: "border-l-amber-500",
  low: "border-l-zinc-600",
};

export function TaskCard({ task }: { task: Task }) {
  return (
    <div
      className={`rounded-md border border-zinc-800 border-l-2 bg-zinc-900 p-3 ${PRIORITY_STYLES[task.priority] ?? ""}`}
    >
      <p className="text-sm leading-snug text-zinc-200">{task.title}</p>

      <div className="mt-2 flex items-center gap-2">
        <span
          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${priorityColor(task.priority)}`}
        >
          {task.priority}
        </span>

        {task.assignedTo && (
          <span className="ml-auto truncate text-[11px] text-zinc-500">
            {task.assignedTo}
          </span>
        )}
      </div>
    </div>
  );
}

function priorityColor(p: string): string {
  switch (p) {
    case "high":
      return "bg-red-950 text-red-400";
    case "medium":
      return "bg-amber-950 text-amber-400";
    default:
      return "bg-zinc-800 text-zinc-400";
  }
}
