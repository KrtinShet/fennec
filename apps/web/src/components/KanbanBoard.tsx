import { useState, useMemo, useRef, useEffect } from "react";
import { useTasks, useAgents } from "../hooks/useDaemon.js";
import { usePolling } from "../hooks/use-polling.js";
import { useProject } from "../hooks/useProject.js";
import { usePanelState } from "../hooks/usePanelState.js";
import { api } from "../lib/api.js";
import { formatUptime } from "../lib/format.js";
import type { Task, TaskStatus, TaskPriority, Project, PanelState } from "../lib/types.js";
import { KANBAN_COLUMNS } from "../lib/types.js";
import { Pill, EmptyState, StatusDot } from "./ui/index.js";

/* ─── Priority filter options ──────────────────────────── */

type PriorityFilter = "all" | TaskPriority;

const PRIORITY_FILTERS: { value: PriorityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

/* ─── Priority indicator ─────────────────────────────────── */

const PRIORITY_INDICATOR: Record<string, string> = {
  high: "text-fennec-red-400",
  medium: "text-cream-400",
  low: "text-charcoal-50",
};

const PRIORITY_ICON: Record<string, string> = {
  high: "!!!",
  medium: "!!",
  low: "!",
};

/* ─── Pipeline Board ───────────────────────────────────── */

interface KanbanBoardProps {
  projectId?: string;
}

export function KanbanBoard({ projectId: propProjectId }: KanbanBoardProps) {
  const { projectId: ctxProjectId } = useProject();
  const scopedProjectId = propProjectId ?? ctxProjectId ?? undefined;

  const { tasks, loading, error, refetch } = useTasks(
    scopedProjectId ? { projectId: scopedProjectId } : undefined,
  );
  const { agents } = useAgents();
  const { data: projects } = usePolling(() => api.projects.list(), 15_000);
  const { openPanel } = usePanelState();

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  // Track previous status for transition animation
  const prevStatusMap = useRef<Map<string, string>>(new Map());
  const [movedTaskIds, setMovedTaskIds] = useState<Set<string>>(new Set());

  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    return tasks.filter((t) => {
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (!scopedProjectId && projectFilter !== "all" && t.projectId !== projectFilter) return false;
      return true;
    });
  }, [tasks, priorityFilter, projectFilter, scopedProjectId]);

  // Detect column changes for animation
  useEffect(() => {
    if (!filteredTasks.length) return;

    const moved = new Set<string>();
    for (const task of filteredTasks) {
      const prev = prevStatusMap.current.get(task.id);
      if (prev && prev !== task.status) {
        moved.add(task.id);
      }
    }

    if (moved.size > 0) {
      setMovedTaskIds(moved);
      const timer = setTimeout(() => setMovedTaskIds(new Set()), 500);
      return () => clearTimeout(timer);
    }

    // Update the map
    const nextMap = new Map<string, string>();
    for (const task of filteredTasks) {
      nextMap.set(task.id, task.status);
    }
    prevStatusMap.current = nextMap;
  }, [filteredTasks]);

  const grouped = useMemo(() => {
    const map = new Map<TaskStatus, Task[]>();
    for (const task of filteredTasks) {
      const arr = map.get(task.status);
      if (arr) arr.push(task);
      else map.set(task.status, [task]);
    }
    return map;
  }, [filteredTasks]);

  const projectList = useMemo<Project[]>(() => {
    if (!projects) return [];
    return projects as Project[];
  }, [projects]);

  const agentList = agents ?? [];

  // Build a map of taskId -> agent for quick lookup
  const agentByTaskId = useMemo(() => {
    const map = new Map<string, (typeof agentList)[number]>();
    for (const agent of agentList) {
      if (agent.taskId) {
        map.set(agent.taskId, agent);
      }
    }
    return map;
  }, [agentList]);

  const showProjectFilter = !scopedProjectId && projectList.length > 1;

  if (loading && !tasks) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-1.5 w-1.5 rounded-full bg-cream-500/40 animate-pulse-dot" />
          <span className="text-xs text-cream-500/60">Loading pipeline...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center p-5">
        <EmptyState title="Failed to load tasks" description={error} />
      </div>
    );
  }

  const totalCount = filteredTasks.length;

  return (
    <div className="flex flex-1 flex-col bg-charcoal-400">
      {/* Filter bar */}
      <div className="flex items-center gap-4 border-b border-charcoal-50/10 px-5 py-2.5">
        <div className="flex items-center gap-1">
          {PRIORITY_FILTERS.map((f) => (
            <Pill key={f.value} active={priorityFilter === f.value} onClick={() => setPriorityFilter(f.value)}>
              {f.label}
            </Pill>
          ))}
        </div>

        {showProjectFilter && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded border border-charcoal-50/20 bg-transparent px-2 py-1 text-[11px] text-cream-500 outline-none hover:border-charcoal-50/40 transition-colors"
          >
            <option value="all">All Projects</option>
            {projectList.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}

        <span className="ml-auto font-mono text-[11px] text-cream-500/40 tabular-nums">
          {totalCount}
        </span>
      </div>

      {/* Columns */}
      <div className="flex-1 overflow-x-auto p-4">
        <div className="grid grid-cols-5 gap-px min-w-[900px] bg-charcoal-50/8 rounded-lg overflow-hidden">
          {KANBAN_COLUMNS.map((col) => {
            const items = grouped.get(col.id) ?? [];

            return (
              <div key={col.id} className="flex flex-col bg-charcoal-400 min-h-[400px]">
                {/* Column header */}
                <div className="flex items-center gap-2 px-3 py-3">
                  <h3 className="text-[11px] font-medium uppercase tracking-widest text-cream-500/50">
                    {col.label}
                  </h3>
                  <span className="font-mono text-[10px] text-cream-500/30 tabular-nums">
                    {items.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex flex-1 flex-col gap-1 px-1.5 pb-2">
                  {items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center min-h-[60px]">
                      <span className="text-[10px] text-cream-500/20">--</span>
                    </div>
                  ) : (
                    items.map((task) => {
                      const taskAgent = agentByTaskId.get(task.id);
                      const isMoved = movedTaskIds.has(task.id);

                      return (
                        <KanbanCard
                          key={task.id}
                          task={task}
                          agent={taskAgent}
                          isMoved={isMoved}
                          onUpdate={refetch}
                          onOpenPanel={openPanel}
                        />
                      );
                    })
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

/* ─── Kanban Card ────────────────────────────────────────── */

interface KanbanCardProps {
  task: Task;
  agent?: { sessionId: string; startedAt?: number };
  isMoved: boolean;
  onUpdate: () => void;
  onOpenPanel: (state: PanelState) => void;
}

function KanbanCard({ task, agent, isMoved, onUpdate, onOpenPanel }: KanbanCardProps) {
  const [executing, setExecuting] = useState(false);

  async function handleExecute(e: React.MouseEvent) {
    e.stopPropagation();
    if (executing) return;
    setExecuting(true);
    try {
      await api.tasks.execute(task.id);
      onUpdate();
    } catch {
      // polling will catch up
    } finally {
      setExecuting(false);
    }
  }

  function handleViewAgent(e: React.MouseEvent) {
    e.stopPropagation();
    if (agent) {
      onOpenPanel({ type: "agent-theater", sessionId: agent.sessionId });
    }
  }

  async function handleApprove(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await api.tasks.update(task.id, { status: "done" });
      onUpdate();
    } catch {
      // polling will catch up
    }
  }

  return (
    <div
      onClick={() => onOpenPanel({ type: "task-detail", taskId: task.id })}
      className={`
        group cursor-pointer rounded-md px-3 py-2.5
        transition-all duration-200
        bg-charcoal-200/60 hover:bg-charcoal-200
        ${agent ? "ring-1 ring-teal-500/20" : ""}
        ${isMoved ? "animate-fade-in" : ""}
      `}
    >
      {/* Row 1: priority indicator + title */}
      <div className="flex items-start gap-2">
        <span className={`mt-0.5 font-mono text-[10px] font-bold leading-none select-none ${PRIORITY_INDICATOR[task.priority] ?? "text-charcoal-50"}`}>
          {PRIORITY_ICON[task.priority] ?? "!"}
        </span>
        <p className="flex-1 text-[13px] leading-snug font-medium text-cream-100 line-clamp-2">
          {task.title}
        </p>
      </div>

      {/* Row 2: description preview */}
      {task.description && (
        <p className="mt-1 ml-5 text-xs text-cream-500/70 line-clamp-1">{task.description}</p>
      )}

      {/* Inline agent progress */}
      {agent && (
        <div className="mt-1.5 ml-5 flex items-center gap-1.5">
          <StatusDot status="active" pulse size="sm" />
          <span className="font-mono text-[10px] text-teal-400">{agent.sessionId.slice(0, 8)}</span>
          <span className="font-mono text-[10px] text-cream-500/50">{formatUptime(agent.startedAt ?? Date.now())}</span>
        </div>
      )}

      {/* Row 3: metadata + quick actions */}
      <div className="mt-1.5 ml-5 flex items-center gap-3">
        <span className="font-mono text-[10px] uppercase tracking-wider text-cream-500/50">
          {task.workflowType}
        </span>

        {/* Quick actions on hover */}
        <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {task.status === "open" && (
            <button
              onClick={handleExecute}
              disabled={executing}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-teal-400 bg-teal-500/10 hover:bg-teal-500/20 transition-colors disabled:opacity-40"
            >
              {executing ? "..." : "Execute"}
            </button>
          )}
          {task.status === "in_progress" && agent && (
            <button
              onClick={handleViewAgent}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-cream-400 bg-charcoal-50/30 hover:bg-charcoal-50/50 transition-colors"
            >
              View
            </button>
          )}
          {task.status === "review" && (
            <button
              onClick={handleApprove}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-teal-400 bg-teal-500/10 hover:bg-teal-500/20 transition-colors"
            >
              Approve
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
