import { useState, useMemo } from "react";
import { useTasks } from "../hooks/useDaemon.js";
import { usePolling } from "../hooks/use-polling.js";
import { api } from "../lib/api.js";
import type { Task, TaskStatus, TaskPriority, Project } from "../lib/types.js";
import { KANBAN_COLUMNS } from "../lib/types.js";
import { TaskCard } from "./TaskCard.js";
import { Pill, Badge, EmptyState } from "./ui/index.js";

/* ─── Column visual config ─────────────────────────────── */

interface ColumnStyle {
  topBorder: string;
  gradient: string;
}

const COLUMN_STYLES: Record<TaskStatus, ColumnStyle> = {
  open: {
    topBorder: "border-t-cream-500/30",
    gradient: "from-cream-500/5 to-transparent",
  },
  assigned: {
    topBorder: "border-t-teal-500/30",
    gradient: "from-teal-500/5 to-transparent",
  },
  in_progress: {
    topBorder: "border-t-teal-500",
    gradient: "from-teal-500/10 to-transparent",
  },
  review: {
    topBorder: "border-t-fennec-red-500/50",
    gradient: "from-fennec-red-500/8 to-transparent",
  },
  done: {
    topBorder: "border-t-teal-500/20",
    gradient: "from-teal-500/3 to-transparent",
  },
  closed: {
    topBorder: "border-t-charcoal-50/20",
    gradient: "from-charcoal-50/5 to-transparent",
  },
};

/* ─── Priority filter options ──────────────────────────── */

type PriorityFilter = "all" | TaskPriority;

const PRIORITY_FILTERS: { value: PriorityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

/* ─── Pipeline Board ───────────────────────────────────── */

export function KanbanBoard() {
  const { tasks, loading, error, refetch } = useTasks();
  const { data: projects } = usePolling(() => api.projects.list(), 15_000);

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Filter tasks
  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    return tasks.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (projectFilter !== "all" && t.projectId !== projectFilter) return false;
      return true;
    });
  }, [tasks, priorityFilter, projectFilter]);

  // Group by status
  const grouped = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>();
    for (const task of filteredTasks) {
      const arr = map.get(task.status);
      if (arr) {
        arr.push(task);
      } else {
        map.set(task.status, [task]);
      }
    }
    return map;
  }, [filteredTasks]);

  // Unique projects for filter dropdown
  const projectList = useMemo<Project[]>(() => {
    if (!projects) return [];
    return projects as Project[];
  }, [projects]);

  const hasMultipleProjects = projectList.length > 1;

  /* ─── Loading state ────────────────────────────────── */

  if (loading && !tasks) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-fade-in">
          <div className="h-2 w-2 rounded-full bg-teal-400 animate-pulse-dot" />
          <span className="text-sm text-cream-500">Loading pipeline...</span>
        </div>
      </div>
    );
  }

  /* ─── Error state ──────────────────────────────────── */

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center p-5">
        <EmptyState
          title="Failed to load tasks"
          description={error}
        />
      </div>
    );
  }

  const totalCount = filteredTasks.length;

  return (
    <div className="flex flex-1 flex-col bg-charcoal-400 animate-fade-in">
      {/* ─── Filter Bar ────────────────────────────────── */}
      <div className="flex items-center gap-4 border-b border-charcoal-50/20 px-5 py-3">
        {/* Priority filters */}
        <div className="flex items-center gap-1.5">
          {PRIORITY_FILTERS.map((f) => (
            <Pill
              key={f.value}
              active={priorityFilter === f.value}
              onClick={() => setPriorityFilter(f.value)}
            >
              {f.label}
            </Pill>
          ))}
        </div>

        {/* Project filter dropdown */}
        {hasMultipleProjects && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-charcoal-50/40 bg-charcoal-300 px-3 py-1.5 text-xs text-cream-300 outline-none transition-colors hover:border-charcoal-50/60 focus:border-teal-500/50"
          >
            <option value="all">All Projects</option>
            {projectList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        {/* Task count summary */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-cream-500">
            {totalCount} {totalCount === 1 ? "task" : "tasks"}
          </span>
          {priorityFilter !== "all" && (
            <Badge variant="muted" size="sm">
              {priorityFilter} priority
            </Badge>
          )}
        </div>
      </div>

      {/* ─── Pipeline Columns ──────────────────────────── */}
      <div className="flex-1 overflow-x-auto p-5">
        <div className="grid grid-cols-5 gap-4 min-w-[900px]">
          {KANBAN_COLUMNS.map((col) => {
            const items = grouped.get(col.id) ?? [];
            const style = COLUMN_STYLES[col.id] ?? COLUMN_STYLES.open;

            return (
              <div
                key={col.id}
                className={`flex flex-col gap-2 min-h-[300px] rounded-xl border-t-2 bg-gradient-to-b ${style.topBorder} ${style.gradient}`}
              >
                {/* Column header */}
                <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-cream-400">
                    {col.label}
                  </h3>
                  <span className="rounded-full bg-charcoal-50/60 px-2 py-0.5 text-[10px] font-medium tabular-nums text-cream-500">
                    {items.length}
                  </span>
                </div>

                {/* Task cards */}
                <div className="flex flex-1 flex-col gap-2 px-2 pb-2">
                  {items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-charcoal-50/20 min-h-[80px]">
                      <span className="text-[11px] text-cream-500/50">No tasks</span>
                    </div>
                  ) : (
                    <div className="stagger-list flex flex-col gap-2">
                      {items.map((task) => (
                        <TaskCard key={task.id} task={task} onUpdate={refetch} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
