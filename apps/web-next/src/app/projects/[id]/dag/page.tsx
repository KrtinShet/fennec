"use client";

import { use, useMemo, useRef, useCallback, useState } from "react";
import { useTasks } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { Card, EmptyState, SectionHeader, StatusDot, Pill } from "@/components/ui";
import type { Task, TaskStatus } from "@/lib/types";

/* ─── Constants ────────────────────────────────────────────── */

const STATUS_ORDER: TaskStatus[] = ["open", "assigned", "in_progress", "review", "done"];

const STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  review: "Review",
  done: "Done",
  closed: "Closed",
};

const STATUS_TO_DOT: Record<TaskStatus, "pending" | "active" | "completed" | "idle" | "default"> = {
  open: "pending",
  assigned: "idle",
  in_progress: "active",
  review: "active",
  done: "completed",
  closed: "default",
};

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-fennec-red-400",
  medium: "bg-cream-400",
  low: "bg-cream-500/40",
};

const NODE_W = 200;
const NODE_H = 72;
const NODE_GAP_X = 32;
const NODE_GAP_Y = 24;
const COL_HEADER_H = 40;
const ARROW_HEAD_SIZE = 6;

type ViewMode = "pipeline" | "grid";

/* ─── Pipeline Layout Helpers ──────────────────────────────── */

interface NodePosition {
  task: Task;
  x: number;
  y: number;
  colIndex: number;
}

function computePipelineLayout(tasks: Task[]): {
  nodes: NodePosition[];
  columns: { status: TaskStatus; label: string; x: number; count: number }[];
  totalWidth: number;
  totalHeight: number;
} {
  // Group tasks by status in pipeline order
  const grouped: Partial<Record<TaskStatus, Task[]>> = {};
  for (const t of tasks) {
    const list = grouped[t.status];
    if (list) {
      list.push(t);
    } else {
      grouped[t.status] = [t];
    }
  }

  // Only show columns that have tasks or are in the standard pipeline
  const activeStatuses = STATUS_ORDER.filter((s) => {
    const list = grouped[s];
    return list && list.length > 0;
  });

  if (activeStatuses.length === 0) {
    return { nodes: [], columns: [], totalWidth: 0, totalHeight: 0 };
  }

  const colWidth = NODE_W + NODE_GAP_X;
  const nodes: NodePosition[] = [];
  const columns: { status: TaskStatus; label: string; x: number; count: number }[] = [];

  let maxRows = 0;
  for (const status of activeStatuses) {
    const list = grouped[status] ?? [];
    if (list.length > maxRows) maxRows = list.length;
  }

  for (let colIdx = 0; colIdx < activeStatuses.length; colIdx++) {
    const status = activeStatuses[colIdx]!;
    const list = grouped[status] ?? [];
    const colX = colIdx * colWidth;

    columns.push({
      status,
      label: STATUS_LABELS[status],
      x: colX,
      count: list.length,
    });

    for (let rowIdx = 0; rowIdx < list.length; rowIdx++) {
      const task = list[rowIdx]!;
      nodes.push({
        task,
        x: colX,
        y: COL_HEADER_H + rowIdx * (NODE_H + NODE_GAP_Y),
        colIndex: colIdx,
      });
    }
  }

  const totalWidth = activeStatuses.length * colWidth - NODE_GAP_X;
  const totalHeight = COL_HEADER_H + maxRows * (NODE_H + NODE_GAP_Y) - NODE_GAP_Y;

  return { nodes, columns, totalWidth, totalHeight };
}

/* ─── SVG Arrow Helpers ────────────────────────────────────── */

function ColumnArrow({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  const startX = x1 + NODE_W + 4;
  const endX = x2 - 4;
  const midY = y;

  if (endX <= startX) return null;

  const d = `M ${startX} ${midY} L ${endX - ARROW_HEAD_SIZE} ${midY}`;

  return (
    <g>
      <path d={d} stroke="currentColor" strokeWidth={1.5} fill="none" className="text-cream-500/20" />
      <polygon
        points={`${endX},${midY} ${endX - ARROW_HEAD_SIZE},${midY - ARROW_HEAD_SIZE / 2} ${endX - ARROW_HEAD_SIZE},${midY + ARROW_HEAD_SIZE / 2}`}
        className="fill-cream-500/20"
      />
    </g>
  );
}

/* ─── Task Node Component ──────────────────────────────────── */

function TaskNode({
  task,
  x,
  y,
  onClick,
}: {
  task: Task;
  x: number;
  y: number;
  onClick: () => void;
}) {
  return (
    <div
      className="absolute cursor-pointer rounded-lg border border-charcoal-50/30 bg-charcoal-200 px-3 py-2.5 transition-all duration-150 hover:border-charcoal-50/60 hover:bg-charcoal-100 hover:shadow-lg hover:shadow-black/20"
      style={{
        left: x,
        top: y,
        width: NODE_W,
        height: NODE_H,
      }}
      onClick={onClick}
    >
      <div className="flex items-start gap-2">
        <div className="mt-1 shrink-0">
          <StatusDot status={STATUS_TO_DOT[task.status]} pulse={task.status === "in_progress"} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-cream-200 leading-tight">
            {task.title}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[10px] text-cream-500">
              {STATUS_LABELS[task.status]}
            </span>
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${PRIORITY_COLORS[task.priority] ?? "bg-cream-500/40"}`} />
            <span className="text-[10px] text-cream-500/60">
              {task.priority}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Grid View Component ──────────────────────────────────── */

function GridView({ tasks, onTaskClick }: { tasks: Task[]; onTaskClick: (taskId: string) => void }) {
  const grouped = useMemo(() => {
    const map: Partial<Record<TaskStatus, Task[]>> = {};
    for (const t of tasks) {
      const list = map[t.status];
      if (list) {
        list.push(t);
      } else {
        map[t.status] = [t];
      }
    }
    return map;
  }, [tasks]);

  const activeStatuses = STATUS_ORDER.filter((s) => {
    const list = grouped[s];
    return list && list.length > 0;
  });

  if (activeStatuses.length === 0) {
    return (
      <EmptyState
        title="No tasks"
        description="Create tasks to see them visualized here"
      />
    );
  }

  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${activeStatuses.length}, minmax(180px, 1fr))` }}>
      {activeStatuses.map((status) => {
        const list = grouped[status] ?? [];
        return (
          <div key={status}>
            <div className="mb-2 flex items-center gap-2">
              <StatusDot status={STATUS_TO_DOT[status]} />
              <span className="text-xs font-medium text-cream-300">
                {STATUS_LABELS[status]}
              </span>
              <span className="text-[10px] text-cream-500/50 tabular-nums">
                {list.length}
              </span>
            </div>
            <div className="space-y-1.5">
              {list.map((task) => (
                <Card
                  key={task.id}
                  hover
                  className="px-3 py-2.5"
                  onClick={() => onTaskClick(task.id)}
                >
                  <div className="flex items-start gap-2">
                    <span className={`mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full ${PRIORITY_COLORS[task.priority] ?? "bg-cream-500/40"}`} />
                    <p className="text-xs text-cream-200 leading-tight line-clamp-2">
                      {task.title}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Pipeline View (SVG + positioned divs) ────────────────── */

function PipelineView({ tasks, onTaskClick }: { tasks: Task[]; onTaskClick: (taskId: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [scrollStart, setScrollStart] = useState({ x: 0, y: 0 });

  const { nodes, columns, totalWidth, totalHeight } = useMemo(
    () => computePipelineLayout(tasks),
    [tasks],
  );

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only start drag on the background, not on task nodes
    if ((e.target as HTMLElement).closest("[data-task-node]")) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    const container = containerRef.current;
    if (container) {
      setScrollStart({ x: container.scrollLeft, y: container.scrollTop });
    }
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    const container = containerRef.current;
    if (!container) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    container.scrollLeft = scrollStart.x - dx;
    container.scrollTop = scrollStart.y - dy;
  }, [isDragging, dragStart, scrollStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  if (nodes.length === 0) {
    return (
      <EmptyState
        title="No tasks to visualize"
        description="Create tasks to see the dependency pipeline"
      />
    );
  }

  const padding = 40;
  const canvasW = totalWidth + padding * 2;
  const canvasH = totalHeight + padding * 2;

  // Arrow Y position: middle of the header area
  const arrowY = COL_HEADER_H / 2;

  return (
    <div
      ref={containerRef}
      className={`flex-1 overflow-auto ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div
        className="relative"
        style={{
          width: canvasW,
          height: canvasH,
          minWidth: "100%",
          minHeight: "100%",
        }}
      >
        {/* SVG layer for arrows */}
        <svg
          className="pointer-events-none absolute inset-0"
          width={canvasW}
          height={canvasH}
          style={{ left: 0, top: 0 }}
        >
          <g transform={`translate(${padding}, ${padding})`}>
            {/* Column flow arrows */}
            {columns.map((col, i) => {
              const next = columns[i + 1];
              if (!next) return null;
              return (
                <ColumnArrow
                  key={`arrow-${col.status}`}
                  x1={col.x}
                  x2={next.x}
                  y={arrowY}
                />
              );
            })}
          </g>
        </svg>

        {/* Node layer */}
        <div
          className="absolute"
          style={{ left: padding, top: padding, width: totalWidth, height: totalHeight }}
        >
          {/* Column headers */}
          {columns.map((col) => (
            <div
              key={`header-${col.status}`}
              className="absolute flex items-center gap-2"
              style={{ left: col.x, top: 0, width: NODE_W, height: COL_HEADER_H }}
            >
              <StatusDot status={STATUS_TO_DOT[col.status]} size="md" />
              <span className="text-xs font-semibold text-cream-300">
                {col.label}
              </span>
              <span className="text-[10px] text-cream-500/50 tabular-nums">
                {col.count}
              </span>
            </div>
          ))}

          {/* Task nodes */}
          {nodes.map((node) => (
            <div key={node.task.id} data-task-node>
              <TaskNode
                task={node.task}
                x={node.x}
                y={node.y}
                onClick={() => onTaskClick(node.task.id)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Page Component ───────────────────────────────────────── */

export default function DagPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { openPanel } = usePanelState();
  const { data: tasks, isLoading } = useTasks({ projectId: id });
  const [view, setView] = useState<ViewMode>("pipeline");

  const taskList = useMemo(() => {
    if (!tasks) return [];
    // Filter out closed tasks for visualization
    return tasks.filter((t) => t.status !== "closed");
  }, [tasks]);

  const handleTaskClick = useCallback(
    (taskId: string) => {
      openPanel("task-detail", { taskId });
    },
    [openPanel],
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-charcoal-50/10 px-5 py-2">
        <div className="flex items-center gap-3">
          <SectionHeader title="Task DAG" count={taskList.length} />
          <div className="flex items-center gap-1 ml-2">
            <Pill active={view === "pipeline"} onClick={() => setView("pipeline")}>
              Pipeline
            </Pill>
            <Pill active={view === "grid"} onClick={() => setView("grid")}>
              Grid
            </Pill>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-cream-500/40">
            Dependencies will be visualized when tasks have linked dependencies
          </span>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="space-y-3 w-80">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-16 animate-shimmer">{" "}</Card>
            ))}
          </div>
        </div>
      ) : taskList.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            title="No tasks yet"
            description="Create tasks on the Board tab to see them visualized here"
          />
        </div>
      ) : view === "pipeline" ? (
        <PipelineView tasks={taskList} onTaskClick={handleTaskClick} />
      ) : (
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <GridView tasks={taskList} onTaskClick={handleTaskClick} />
        </div>
      )}
    </div>
  );
}
