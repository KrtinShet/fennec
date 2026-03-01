"use client";

import { use, useMemo, useCallback, memo, useState, useEffect } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  BackgroundVariant,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
  type OnNodesChange,
  type OnEdgesChange,
  applyNodeChanges,
  applyEdgeChanges,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useTasks, useTaskEdges } from "@/hooks/use-queries";
import { usePanelState } from "@/hooks/use-panel";
import { EmptyState, SectionHeader } from "@/components/ui";
import type { Task, TaskStatus, TaskPriority } from "@/lib/types";

/* ─── Status theme ────────────────────────────────────────── */

const STATUS_ORDER: TaskStatus[] = ["open", "assigned", "in_progress", "review", "done"];

const STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  review: "Review",
  done: "Done",
  closed: "Closed",
};

const STATUS_THEME: Record<TaskStatus, {
  stripe: string;
  bg: string;
  border: string;
  text: string;
  badgeBg: string;
  badgeText: string;
}> = {
  open: {
    stripe: "#64748b",
    bg: "#1e2330",
    border: "#334155",
    text: "#94a3b8",
    badgeBg: "#334155",
    badgeText: "#94a3b8",
  },
  assigned: {
    stripe: "#a78bfa",
    bg: "#1e1b2e",
    border: "#4c3d8f",
    text: "#c4b5fd",
    badgeBg: "#3b2d6e",
    badgeText: "#c4b5fd",
  },
  in_progress: {
    stripe: "#2dd4bf",
    bg: "#0f2a2a",
    border: "#1a5c52",
    text: "#5eead4",
    badgeBg: "#134e45",
    badgeText: "#5eead4",
  },
  review: {
    stripe: "#f59e0b",
    bg: "#2a2010",
    border: "#78560a",
    text: "#fbbf24",
    badgeBg: "#5c420a",
    badgeText: "#fcd34d",
  },
  done: {
    stripe: "#22c55e",
    bg: "#0f2a1a",
    border: "#166534",
    text: "#4ade80",
    badgeBg: "#14532d",
    badgeText: "#4ade80",
  },
  closed: {
    stripe: "#4b5563",
    bg: "#1a1a1e",
    border: "#374151",
    text: "#6b7280",
    badgeBg: "#1f2937",
    badgeText: "#6b7280",
  },
};

const PRIORITY_COLORS: Record<TaskPriority, { dot: string; bg: string; text: string; label: string }> = {
  high: { dot: "#ef4444", bg: "#451215", text: "#fca5a5", label: "HIGH" },
  medium: { dot: "#f59e0b", bg: "#45320a", text: "#fcd34d", label: "MED" },
  low: { dot: "#64748b", bg: "#1e293b", text: "#94a3b8", label: "LOW" },
};

const NODE_WIDTH = 280;
const COL_GAP = 360;
const ROW_GAP = 120;

/* ─── Helpers ──────────────────────────────────────────────── */

/** Strip [SEVERITY] prefix and finding ID prefix from titles */
function cleanTitle(title: string): string {
  return title
    .replace(/^\[(CRITICAL|HIGH|MEDIUM|LOW|INFO|INFORMATIONAL)\]\s*/i, "")
    .replace(/^[A-Z]+-[A-Z0-9]+\d+:\s*/, "");
}

/* ─── Custom Task Node ─────────────────────────────────────── */

type TaskNodeData = {
  task: Task;
  depCount: number;
  onTaskClick: (taskId: string) => void;
};

type TaskFlowNode = Node<TaskNodeData, "task">;

const TaskNode = memo(function TaskNode({ data }: NodeProps<TaskFlowNode>) {
  const { task, depCount, onTaskClick } = data;
  const theme = STATUS_THEME[task.status];
  const priority = PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS.low;
  const title = cleanTitle(task.title);

  return (
    <div
      onClick={() => onTaskClick(task.id)}
      className="cursor-pointer rounded-lg overflow-hidden transition-all duration-150 hover:brightness-125 hover:shadow-2xl hover:shadow-black/40"
      style={{
        width: NODE_WIDTH,
        backgroundColor: theme.bg,
        border: `1px solid ${theme.border}`,
      }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{
          background: theme.stripe,
          border: "none",
          width: 7,
          height: 7,
        }}
      />

      <div className="px-3 py-2.5">
        {/* Status + Priority row */}
        <div className="flex items-center justify-between mb-2">
          <span
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest"
            style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
          >
            {STATUS_LABELS[task.status]}
          </span>
          <span
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: priority.bg, color: priority.text }}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: priority.dot }}
            />
            {priority.label}
          </span>
        </div>

        {/* Title */}
        <p
          className="text-[11px] font-medium leading-snug line-clamp-2 mb-2"
          style={{ color: "#e2ddd5" }}
        >
          {title}
        </p>

        {/* Footer: ID + deps */}
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9px]" style={{ color: theme.text, opacity: 0.5 }}>
            {task.id.slice(0, 8)}
          </span>
          <div className="flex items-center gap-2">
            {task.assignedTo && (
              <span className="text-[9px] truncate max-w-[60px]" style={{ color: theme.text, opacity: 0.6 }}>
                {task.assignedTo}
              </span>
            )}
            {depCount > 0 && (
              <span
                className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-mono"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                {depCount} dep{depCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        style={{
          background: theme.stripe,
          border: "none",
          width: 7,
          height: 7,
        }}
      />
    </div>
  );
});

const nodeTypes = { task: TaskNode };

/* ─── Layout ───────────────────────────────────────────────── */

function computeLayout(
  tasks: Task[],
  edges: { taskId: string; dependsOnTaskId: string }[],
  onTaskClick: (taskId: string) => void,
): { nodes: TaskFlowNode[]; edges: Edge[] } {
  const depCounts = new Map<string, number>();
  for (const e of edges) {
    depCounts.set(e.taskId, (depCounts.get(e.taskId) ?? 0) + 1);
  }

  const grouped: Partial<Record<TaskStatus, Task[]>> = {};
  for (const t of tasks) {
    const list = grouped[t.status];
    if (list) list.push(t);
    else grouped[t.status] = [t];
  }

  const activeStatuses = STATUS_ORDER.filter((s) => grouped[s]?.length);
  const flowNodes: TaskFlowNode[] = [];

  for (let colIdx = 0; colIdx < activeStatuses.length; colIdx++) {
    const status = activeStatuses[colIdx]!;
    const list = grouped[status] ?? [];

    for (let rowIdx = 0; rowIdx < list.length; rowIdx++) {
      const task = list[rowIdx]!;
      flowNodes.push({
        id: task.id,
        type: "task",
        position: {
          x: colIdx * COL_GAP,
          y: rowIdx * ROW_GAP,
        },
        data: {
          task,
          depCount: depCounts.get(task.id) ?? 0,
          onTaskClick,
        },
      });
    }
  }

  const flowEdges: Edge[] = edges.map((e) => {
    const targetTask = tasks.find((t) => t.id === e.taskId);
    const edgeColor = targetTask
      ? STATUS_THEME[targetTask.status].stripe
      : "#2dd4bf";

    return {
      id: `${e.dependsOnTaskId}->${e.taskId}`,
      source: e.dependsOnTaskId,
      target: e.taskId,
      animated: true,
      type: "smoothstep",
      style: { stroke: edgeColor, strokeWidth: 2, opacity: 0.6 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: edgeColor,
        width: 14,
        height: 14,
      },
    };
  });

  return { nodes: flowNodes, edges: flowEdges };
}

/* ─── MiniMap ──────────────────────────────────────────────── */

function minimapNodeColor(node: Node): string {
  const data = node.data as TaskNodeData | undefined;
  if (!data?.task) return "#374151";
  return STATUS_THEME[data.task.status]?.stripe ?? "#374151";
}

/* ─── Inner Flow (needs ReactFlowProvider ancestor) ────────── */

function DagFlow({
  initialNodes,
  initialEdges,
}: {
  initialNodes: TaskFlowNode[];
  initialEdges: Edge[];
}) {
  const { fitView } = useReactFlow();
  const [nodes, setNodes] = useState<TaskFlowNode[]>(initialNodes);
  const [flowEdges, setFlowEdges] = useState<Edge[]>(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setFlowEdges(initialEdges);
    // Re-fit after nodes update from search filtering
    const timer = setTimeout(() => { void fitView({ padding: 0.3, duration: 300 }); }, 50);
    return () => clearTimeout(timer);
  }, [initialNodes, initialEdges, fitView]);

  const onNodesChange: OnNodesChange<TaskFlowNode> = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    [],
  );
  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => setFlowEdges((eds) => applyEdgeChanges(changes, eds)),
    [],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={flowEdges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.3 }}
      proOptions={{ hideAttribution: true }}
      colorMode="dark"
      minZoom={0.05}
      maxZoom={2.5}
      defaultEdgeOptions={{
        type: "smoothstep",
        animated: true,
      }}
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={24}
        size={1}
        color="#ffffff06"
      />
      <Controls
        showInteractive={false}
        className="!bg-bg-surface !border-border-default !shadow-lg [&>button]:!bg-bg-surface [&>button]:!border-border-default [&>button]:!text-text-secondary [&>button:hover]:!bg-bg-elevated"
      />
      <MiniMap
        nodeColor={minimapNodeColor}
        nodeStrokeWidth={0}
        maskColor="rgba(0, 0, 0, 0.6)"
        className="!bg-bg-page !border-border-default"
        pannable
        zoomable
      />
    </ReactFlow>
  );
}

/* ─── Page ─────────────────────────────────────────────────── */

export default function DagPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { openPanel } = usePanelState();
  const { data: tasks, isLoading: tasksLoading } = useTasks({ projectId: id });
  const { data: edgesData } = useTaskEdges(id);
  const [searchQuery, setSearchQuery] = useState("");

  const handleTaskClick = useCallback(
    (taskId: string) => {
      openPanel("task-detail", { taskId });
    },
    [openPanel],
  );

  const taskList = useMemo(() => {
    if (!tasks) return [];
    let filtered = tasks.filter((t) => t.status !== "closed");
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter((t) =>
        t.title.toLowerCase().includes(q) ||
        (t.description?.toLowerCase().includes(q) ?? false)
      );
    }
    return filtered;
  }, [tasks, searchQuery]);

  const layout = useMemo(
    () => computeLayout(taskList, edgesData ?? [], handleTaskClick),
    [taskList, edgesData, handleTaskClick],
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-subtle px-5 py-2">
        <div className="flex items-center gap-4">
          <SectionHeader title="Task DAG" count={taskList.length} />
          <div className="flex items-center gap-1.5 rounded-lg border border-border-default bg-bg-surface px-3 py-1.5">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="text-text-muted/40 shrink-0">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-40 bg-transparent text-xs text-text-primary placeholder-text-muted/30 outline-none"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="text-text-muted/40 hover:text-text-secondary transition-colors">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {STATUS_ORDER.map((s) => {
            const count = taskList.filter((t) => t.status === s).length;
            if (count === 0) return null;
            const theme = STATUS_THEME[s];
            return (
              <div key={s} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-3 w-1 rounded-sm"
                  style={{ backgroundColor: theme.stripe }}
                />
                <span className="text-[10px]" style={{ color: theme.text }}>
                  {STATUS_LABELS[s]}
                </span>
                <span className="text-[10px] font-mono font-medium" style={{ color: theme.text, opacity: 0.6 }}>
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {tasksLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-text-muted/40 animate-pulse-dot" />
            <span className="text-xs text-text-muted/60">Loading graph...</span>
          </div>
        </div>
      ) : taskList.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            title="No tasks yet"
            description="Create tasks on the Board tab to see them visualized here"
          />
        </div>
      ) : (
        <div style={{ width: "100%", height: "100%", flex: 1, minHeight: 0 }}>
          <ReactFlowProvider>
            <DagFlow initialNodes={layout.nodes} initialEdges={layout.edges} />
          </ReactFlowProvider>
        </div>
      )}
    </div>
  );
}
