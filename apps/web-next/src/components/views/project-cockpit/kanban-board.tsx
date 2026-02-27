"use client";

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from "@hello-pangea/dnd";
import { useQueryClient } from "@tanstack/react-query";
import type { Task, TaskStatus, TaskPriority } from "@/lib/types";
import { KANBAN_COLUMNS } from "@/lib/types";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { useTasks, useAgents } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { useToast } from "@/hooks/use-toast";
import { Pill, EmptyState, StatusDot, Badge, Button } from "@/components/ui";

type PriorityFilter = "all" | TaskPriority;

const PRIORITY_FILTERS: { value: PriorityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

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

interface KanbanBoardProps {
  projectId: string;
}

export function KanbanBoard({ projectId }: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();
  const { data: tasks, isLoading, error } = useTasks({ projectId });
  const { data: agents } = useAgents();

  const toast = useToast();
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [batchExecuting, setBatchExecuting] = useState(false);
  const [optimisticMoves, setOptimisticMoves] = useState<Map<string, TaskStatus>>(new Map());

  const prevStatusMap = useRef<Map<string, string>>(new Map());
  const [movedTaskIds, setMovedTaskIds] = useState<Set<string>>(new Set());

  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    return tasks
      .map((t) => {
        const optimisticStatus = optimisticMoves.get(t.id);
        return optimisticStatus ? { ...t, status: optimisticStatus } : t;
      })
      .filter((t) => priorityFilter === "all" || t.priority === priorityFilter);
  }, [tasks, priorityFilter, optimisticMoves]);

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

  const agentByTaskId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof agents>[number]>();
    for (const agent of agents ?? []) {
      if (agent.taskId) {
        map.set(agent.taskId, agent);
      }
    }
    return map;
  }, [agents]);

  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      const { draggableId, destination } = result;
      if (!destination) return;

      const newStatus = destination.droppableId as TaskStatus;
      const task = filteredTasks.find((t) => t.id === draggableId);
      if (!task || task.status === newStatus) return;

      // Optimistic update
      setOptimisticMoves((prev) => new Map(prev).set(draggableId, newStatus));

      try {
        await api.tasks.update(draggableId, { status: newStatus });
        void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      } catch {
        toast.error("Failed to move task");
      }
      setOptimisticMoves((prev) => {
        const next = new Map(prev);
        next.delete(draggableId);
        return next;
      });
    },
    [filteredTasks, queryClient],
  );

  const openTasks = filteredTasks.filter((t) => t.status === "open" || t.status === "assigned");

  const handleBatchExecute = useCallback(async () => {
    if (openTasks.length === 0) return;
    setBatchExecuting(true);
    let started = 0;
    for (const task of openTasks) {
      try {
        await api.tasks.execute(task.id);
        started++;
      } catch {
        // Some tasks may already be executing
      }
    }
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["agents"] });
    toast.success(`Started ${started} of ${openTasks.length} tasks`);
    setBatchExecuting(false);
  }, [openTasks, queryClient, toast]);

  if (isLoading && !tasks) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-1.5 w-1.5 rounded-full bg-cream-500/40 animate-pulse-dot" />
          <span className="text-xs text-cream-500/60">Loading board...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 items-center justify-center p-5">
        <EmptyState title="Failed to load tasks" description={String(error)} />
      </div>
    );
  }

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
        <span className="ml-auto font-mono text-[11px] text-cream-500/40 tabular-nums">
          {filteredTasks.length}
        </span>
        {openTasks.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            disabled={batchExecuting}
            onClick={() => void handleBatchExecute()}
          >
            {batchExecuting ? "Starting..." : `Execute ${openTasks.length} Open`}
          </Button>
        )}
        <Button
          size="sm"
          onClick={() => openPanel("create-task", { projectId })}
        >
          + Task
        </Button>
      </div>

      {/* Columns with drag-drop */}
      <DragDropContext onDragEnd={(r) => void handleDragEnd(r)}>
        <div className="flex-1 overflow-x-auto p-4">
          <div className="grid grid-cols-5 gap-px min-w-[900px] bg-charcoal-50/8 rounded-lg overflow-hidden">
            {KANBAN_COLUMNS.map((col) => {
              const items = grouped.get(col.id) ?? [];

              return (
                <Droppable key={col.id} droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex flex-col bg-charcoal-400 min-h-[400px] transition-colors ${
                        snapshot.isDraggingOver ? "bg-charcoal-300/50" : ""
                      }`}
                    >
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
                        {items.length === 0 && !snapshot.isDraggingOver ? (
                          <div className="flex flex-1 items-center justify-center min-h-[60px]">
                            <span className="text-[10px] text-cream-500/20">--</span>
                          </div>
                        ) : (
                          items.map((task, index) => (
                            <Draggable key={task.id} draggableId={task.id} index={index}>
                              {(dragProvided, dragSnapshot) => (
                                <div
                                  ref={dragProvided.innerRef}
                                  {...dragProvided.draggableProps}
                                  {...dragProvided.dragHandleProps}
                                >
                                  <KanbanCard
                                    task={task}
                                    agent={agentByTaskId.get(task.id)}
                                    isMoved={movedTaskIds.has(task.id)}
                                    isDragging={dragSnapshot.isDragging}
                                    projectId={projectId}
                                  />
                                </div>
                              )}
                            </Draggable>
                          ))
                        )}
                        {provided.placeholder}
                      </div>
                    </div>
                  )}
                </Droppable>
              );
            })}
          </div>
        </div>
      </DragDropContext>
    </div>
  );
}

/* ─── Kanban Card ────────────────────────────────────────── */

function KanbanCard({
  task,
  agent,
  isMoved,
  isDragging,
  projectId,
}: {
  task: Task;
  agent?: { sessionId: string; startedAt?: number };
  isMoved: boolean;
  isDragging: boolean;
  projectId: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [executing, setExecuting] = useState(false);
  const queryClient = useQueryClient();

  async function handleExecute(e: React.MouseEvent) {
    e.stopPropagation();
    if (executing) return;
    setExecuting(true);
    try {
      await api.tasks.execute(task.id);
      void queryClient.invalidateQueries({ queryKey: ["tasks", { projectId }] });
    } catch {
      // polling will catch up
    } finally {
      setExecuting(false);
    }
  }

  async function handleApprove(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await api.tasks.update(task.id, { status: "done" });
      void queryClient.invalidateQueries({ queryKey: ["tasks", { projectId }] });
    } catch {
      // polling will catch up
    }
  }

  return (
    <div
      onClick={() => setExpanded((e) => !e)}
      className={`
        group cursor-pointer rounded-md px-3 py-2.5
        transition-all duration-200
        bg-charcoal-200/60 hover:bg-charcoal-200
        ${agent ? "ring-1 ring-teal-500/20" : ""}
        ${isMoved ? "animate-fade-in" : ""}
        ${isDragging ? "shadow-lg shadow-black/40 ring-1 ring-teal-500/30 rotate-1" : ""}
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

      {/* Description preview */}
      {task.description && !expanded && (
        <p className="mt-1 ml-5 text-xs text-cream-500/70 line-clamp-1">{task.description}</p>
      )}

      {/* Expanded details */}
      {expanded && (
        <div className="mt-2 ml-5 space-y-2 border-t border-charcoal-50/15 pt-2">
          {task.description && (
            <p className="text-xs text-cream-400 whitespace-pre-wrap">{task.description}</p>
          )}
          {task.acceptanceCriteria && (
            <div>
              <span className="text-[10px] font-medium uppercase tracking-wider text-cream-500">
                Acceptance Criteria
              </span>
              <p className="mt-0.5 text-xs text-cream-400 whitespace-pre-wrap">
                {task.acceptanceCriteria}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Inline agent progress */}
      {agent && (
        <div className="mt-1.5 ml-5 flex items-center gap-1.5">
          <StatusDot status="active" pulse size="sm" />
          <span className="font-mono text-[10px] text-teal-400">{agent.sessionId.slice(0, 8)}</span>
        </div>
      )}

      {/* Row 3: metadata + quick actions */}
      <div className="mt-1.5 ml-5 flex items-center gap-3">
        <Badge variant="muted" size="sm">{task.workflowType}</Badge>
        <span className="font-mono text-[10px] text-cream-500/40">{relativeTime(task.createdAt)}</span>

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
          {task.status === "review" && (
            <button
              onClick={(e) => void handleApprove(e)}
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
