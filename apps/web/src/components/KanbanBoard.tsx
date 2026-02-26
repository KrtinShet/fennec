import { useCallback } from "react";
import { usePolling } from "../hooks/use-polling.js";
import { api } from "../lib/api.js";
import type { DaemonEvent, Task, TaskStatus } from "../lib/types.js";
import { KANBAN_COLUMNS } from "../lib/types.js";
import { useDaemonEvents } from "../hooks/use-daemon-events.js";
import { TaskCard } from "./TaskCard.js";

export function KanbanBoard() {
  const { data: tasks, loading, error, refetch } = usePolling(() => api.tasks.list(), 5000);

  // Refetch on task-related WebSocket events
  const handleEvent = useCallback(
    (event: DaemonEvent) => {
      if (
        event.event === "task:created" ||
        event.event === "task:updated" ||
        event.event === "task:status_changed"
      ) {
        void refetch();
      }
    },
    [refetch],
  );
  useDaemonEvents(handleEvent);

  if (loading && !tasks) {
    return (
      <div className="flex flex-1 items-center justify-center text-zinc-500">
        Loading tasks...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2">
        <p className="text-sm text-red-400">Failed to load tasks</p>
        <p className="text-xs text-zinc-500">{error}</p>
      </div>
    );
  }

  const grouped = groupByStatus(tasks ?? []);

  return (
    <div className="flex flex-1 gap-4 overflow-x-auto p-4">
      {KANBAN_COLUMNS.map((col) => {
        const items = grouped.get(col.id) ?? [];
        return (
          <div key={col.id} className="flex w-64 shrink-0 flex-col">
            <div className="mb-3 flex items-center gap-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                {col.label}
              </h3>
              <span className="rounded-full bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-500">
                {items.length}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto rounded-lg bg-zinc-950/50 p-2">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-700">
                  No tasks
                </p>
              ) : (
                items.map((task) => <TaskCard key={task.id} task={task} />)
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function groupByStatus(tasks: Task[]): Map<TaskStatus, Task[]> {
  const map = new Map<TaskStatus, Task[]>();
  for (const task of tasks) {
    const arr = map.get(task.status);
    if (arr) {
      arr.push(task);
    } else {
      map.set(task.status, [task]);
    }
  }
  return map;
}
