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
import { Pill, EmptyState, StatusDot, Button } from "@/components/ui";

/* ─── Design tokens (Chorus-inspired, dark mode) ─────────── */

type PriorityFilter = "all" | TaskPriority;

const PRIORITY_FILTERS: { value: PriorityFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const STATUS_BADGE: Record<string, { bg: string; text: string }> = {
  open: { bg: "#3b2a1a", text: "#f59e0b" },
  assigned: { bg: "#1e2440", text: "#818cf8" },
  in_progress: { bg: "#0f2a2a", text: "#2dd4bf" },
  review: { bg: "#2d1f3d", text: "#c084fc" },
  done: { bg: "#0f2a1a", text: "#4ade80" },
  closed: { bg: "#1f1f23", text: "#6b7280" },
};

const PRIORITY_BADGE: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  high: { bg: "#3b1a1a", text: "#fca5a5", dot: "#ef4444", label: "High" },
  medium: { bg: "#3b2a1a", text: "#fcd34d", dot: "#f59e0b", label: "Med" },
  low: { bg: "#1e2230", text: "#94a3b8", dot: "#64748b", label: "Low" },
};

const COLUMN_STYLE: Record<string, { accent: string; bg: string; dragBg: string }> = {
  open: { accent: "#f59e0b", bg: "#1a1814", dragBg: "#221e16" },
  assigned: { accent: "#818cf8", bg: "#17171e", dragBg: "#1e1e28" },
  in_progress: { accent: "#2dd4bf", bg: "#141a1a", dragBg: "#1a2222" },
  review: { accent: "#c084fc", bg: "#1a1520", dragBg: "#221a2a" },
  done: { accent: "#4ade80", bg: "#141a16", dragBg: "#1a221c" },
};

/* ─── Helpers ──────────────────────────────────────────────── */

function stripMarkdown(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/_(.+?)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/\n{2,}/g, " ")
    .replace(/\n/g, " ")
    .trim();
}

function extractPreview(description: string): string {
  const lines = description.split("\n");
  let contentStart = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line === "" || line.startsWith("**") && line.includes(":**")) {
      contentStart = i + 1;
      continue;
    }
    if (line.startsWith("#")) {
      contentStart = i + 1;
      continue;
    }
    break;
  }
  const meaningful = lines.slice(contentStart).join("\n").trim();
  return stripMarkdown(meaningful || description);
}

/* ─── Board ────────────────────────────────────────────────── */

interface KanbanBoardProps {
  projectId: string;
}

export function KanbanBoard({ projectId }: KanbanBoardProps) {
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();
  const { data: tasks, isLoading, error } = useTasks({ projectId });
  const { data: agents } = useAgents();

  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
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
      .filter((t) => priorityFilter === "all" || t.priority === priorityFilter)
      .filter((t) => {
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return t.title.toLowerCase().includes(q) ||
          (t.description?.toLowerCase().includes(q) ?? false);
      });
  }, [tasks, priorityFilter, optimisticMoves, searchQuery]);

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
    <div className="flex flex-1 flex-col">
      {/* Filter bar */}
      <div className="flex items-center gap-4 border-b border-charcoal-50/10 px-5 py-2.5">
        <div className="flex items-center gap-1.5 rounded-lg border border-charcoal-50/30 bg-charcoal-300 px-3 py-1.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="text-cream-500/40 shrink-0">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-40 bg-transparent text-xs text-cream-100 placeholder-cream-500/30 outline-none"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="text-cream-500/40 hover:text-cream-300 transition-colors">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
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

      {/* Columns */}
      <DragDropContext onDragEnd={(r) => void handleDragEnd(r)}>
        <div className="flex flex-1 gap-3 overflow-x-auto p-4">
          {KANBAN_COLUMNS.map((col) => {
            const items = grouped.get(col.id) ?? [];
            const colStyle = COLUMN_STYLE[col.id] ?? { accent: "#f59e0b", bg: "#1a1814", dragBg: "#221e16" };

            return (
              <div
                key={col.id}
                className="flex w-[300px] flex-shrink-0 flex-col rounded-xl p-3"
                style={{ backgroundColor: colStyle.bg }}
              >
                {/* Column header — Chorus style */}
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: colStyle.accent }}
                    />
                    <h3 className="text-sm font-medium text-cream-200">
                      {col.label}
                    </h3>
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: "rgba(255,255,255,0.06)",
                        color: "rgba(255,255,255,0.4)",
                      }}
                    >
                      {items.length}
                    </span>
                  </div>
                </div>

                {/* Droppable area */}
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="flex flex-1 flex-col gap-3 overflow-y-auto min-h-[100px] rounded-lg transition-colors"
                      style={{
                        backgroundColor: snapshot.isDraggingOver ? colStyle.dragBg : "transparent",
                      }}
                    >
                      {items.length === 0 && !snapshot.isDraggingOver ? (
                        <div className="flex h-24 items-center justify-center rounded-lg border border-dashed text-sm"
                          style={{ borderColor: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.15)" }}
                        >
                          No tasks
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
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}

/* ─── Kanban Card (Chorus-inspired) ──────────────────────── */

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
  const [executing, setExecuting] = useState(false);
  const queryClient = useQueryClient();
  const { openPanel } = usePanelState();

  const statusBadge = STATUS_BADGE[task.status] ?? { bg: "#3b2a1a", text: "#f59e0b" };
  const priorityBadge = PRIORITY_BADGE[task.priority] ?? { bg: "#1e2230", text: "#94a3b8", dot: "#64748b", label: "Low" };
  const statusLabel = KANBAN_COLUMNS.find((c) => c.id === task.status)?.label ?? task.status;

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
      onClick={() => openPanel("task-detail", { taskId: task.id })}
      className={`
        group cursor-pointer rounded-xl p-4
        transition-all duration-200
        hover:bg-white/[0.03]
        ${agent ? "ring-1 ring-teal-500/20" : ""}
        ${isMoved ? "animate-fade-in" : ""}
        ${isDragging ? "shadow-xl shadow-black/50 bg-[#1e1e22] rotate-2" : ""}
      `}
    >
      {/* Row 1: Status badge + Priority */}
      <div className="mb-3 flex items-center justify-between">
        <span
          className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={{ backgroundColor: statusBadge.bg, color: statusBadge.text }}
        >
          {statusLabel}
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium"
          style={{ backgroundColor: priorityBadge.bg, color: priorityBadge.text }}
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: priorityBadge.dot }}
          />
          {priorityBadge.label}
        </span>
      </div>

      {/* Title */}
      <h4 className="mb-1.5 text-[13px] font-medium leading-snug text-cream-100 line-clamp-2">
        {task.title}
      </h4>

      {/* Description preview */}
      {task.description && (
        <p className="mb-3 text-xs leading-relaxed text-cream-500/50 line-clamp-2">
          {extractPreview(task.description)}
        </p>
      )}

      {/* Agent indicator */}
      {agent && (
        <div className="mb-2 flex items-center gap-1.5">
          <StatusDot status="active" pulse size="sm" />
          <span className="font-mono text-[10px] text-teal-400">{agent.sessionId.slice(0, 8)}</span>
        </div>
      )}

      {/* Footer: metadata + actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-cream-500/30">
            {task.workflowType}
          </span>
          <span className="text-cream-500/15">|</span>
          <span className="flex items-center gap-1 text-[10px] text-cream-500/30">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {relativeTime(task.createdAt)}
          </span>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {task.status === "open" && (
            <button
              onClick={handleExecute}
              disabled={executing}
              className="rounded-md px-2 py-0.5 text-[10px] font-medium text-teal-400 bg-teal-500/10 hover:bg-teal-500/20 transition-colors disabled:opacity-40"
            >
              {executing ? "..." : "Run"}
            </button>
          )}
          {task.status === "review" && (
            <button
              onClick={(e) => void handleApprove(e)}
              className="rounded-md px-2 py-0.5 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors"
            >
              Approve
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
