"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { Task, TaskStatus } from "@/types/task";
import { STATUS_LABELS } from "@/types/task";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────

interface GraphNode {
  id: string;
  task: Task;
  x: number;
  y: number;
  depth: number;
  column: number;
}

interface GraphEdge {
  id: string;
  from: string;
  to: string;
}

// ─── Constants ────────────────────────────────────────────────────────────

const NODE_W = 160;
const NODE_H = 64;
const GAP_X = 80;
const GAP_Y = 40;
const PADDING = 40;

const STATUS_BORDER: Record<TaskStatus, string> = {
  done: "#22c55e",
  running: "#3b82f6",
  pending: "#6b7280",
  failed: "#ef4444",
  blocked: "#f97316",
  queued: "#6b7280",
  cancelled: "#6b7280",
};

const STATUS_BG: Record<TaskStatus, string> = {
  done: "rgba(34,197,94,0.08)",
  running: "rgba(59,130,246,0.08)",
  pending: "rgba(107,114,128,0.05)",
  failed: "rgba(239,68,68,0.08)",
  blocked: "rgba(249,115,22,0.08)",
  queued: "rgba(107,114,128,0.05)",
  cancelled: "rgba(107,114,128,0.05)",
};

// ─── Layout algorithm ─────────────────────────────────────────────────────

function computeLayout(tasks: Task[]): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  // Compute depth for each task (longest path from a root)
  const depthCache = new Map<string, number>();

  function getDepth(id: string, visited: Set<string>): number {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (visited.has(id)) return 0; // circular guard
    visited.add(id);

    const task = taskMap.get(id);
    if (!task || task.deps.length === 0) {
      depthCache.set(id, 0);
      return 0;
    }

    let maxParentDepth = 0;
    for (const dep of task.deps) {
      if (taskMap.has(dep)) {
        maxParentDepth = Math.max(maxParentDepth, getDepth(dep, visited) + 1);
      }
    }
    depthCache.set(id, maxParentDepth);
    return maxParentDepth;
  }

  for (const task of tasks) {
    getDepth(task.id, new Set());
  }

  // Group tasks by depth
  const depthGroups = new Map<number, Task[]>();
  for (const task of tasks) {
    const d = depthCache.get(task.id) ?? 0;
    if (!depthGroups.has(d)) depthGroups.set(d, []);
    depthGroups.get(d)!.push(task);
  }

  // Position nodes
  const nodes: GraphNode[] = [];
  const maxDepth = Math.max(0, ...depthGroups.keys());

  for (let depth = 0; depth <= maxDepth; depth++) {
    const group = depthGroups.get(depth) ?? [];
    group.forEach((task, col) => {
      nodes.push({
        id: task.id,
        task,
        x: PADDING + depth * (NODE_W + GAP_X),
        y: PADDING + col * (NODE_H + GAP_Y),
        depth,
        column: col,
      });
    });
  }

  // Build edges
  const edges: GraphEdge[] = [];
  for (const task of tasks) {
    for (const depId of task.deps) {
      if (taskMap.has(depId)) {
        edges.push({
          id: `${depId}->${task.id}`,
          from: depId,
          to: task.id,
        });
      }
    }
  }

  return { nodes, edges };
}

// ─── Edge path with arrow ────────────────────────────────────────────────

function EdgePath({
  fromNode,
  toNode,
  highlighted,
}: {
  fromNode: GraphNode;
  toNode: GraphNode;
  highlighted: boolean;
}) {
  const x1 = fromNode.x + NODE_W;
  const y1 = fromNode.y + NODE_H / 2;
  const x2 = toNode.x;
  const y2 = toNode.y + NODE_H / 2;

  const midX = (x1 + x2) / 2;

  const d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={highlighted ? "#60a5fa" : "#374151"}
        strokeWidth={highlighted ? 2 : 1.5}
        opacity={highlighted ? 1 : 0.5}
        className="transition-all duration-150"
      />
      {/* Arrowhead */}
      <polygon
        points={`${x2},${y2} ${x2 - 8},${y2 - 4} ${x2 - 8},${y2 + 4}`}
        fill={highlighted ? "#60a5fa" : "#374151"}
        opacity={highlighted ? 1 : 0.5}
        className="transition-all duration-150"
      />
    </g>
  );
}

// ─── Task node ────────────────────────────────────────────────────────────

function TaskNode({
  node,
  highlighted,
  dimmed,
  onHover,
  onLeave,
  onClick,
}: {
  node: GraphNode;
  highlighted: boolean;
  dimmed: boolean;
  onHover: (id: string) => void;
  onLeave: () => void;
  onClick: (task: Task) => void;
}) {
  const borderColor = STATUS_BORDER[node.task.status];
  const bgColor = STATUS_BG[node.task.status];

  return (
    <foreignObject
      x={node.x}
      y={node.y}
      width={NODE_W}
      height={NODE_H}
      className="cursor-pointer"
    >
      <div
        onMouseEnter={() => onHover(node.id)}
        onMouseLeave={onLeave}
        onClick={() => onClick(node.task)}
        className={cn(
          "h-full w-full rounded-lg border px-3 py-2 flex flex-col justify-center transition-all duration-150",
          highlighted && "ring-1 ring-blue-400/50 scale-[1.02]",
          dimmed && "opacity-30",
        )}
        style={{
          borderColor: highlighted ? "#60a5fa" : borderColor,
          backgroundColor: bgColor,
        }}
      >
        <p className="text-[11px] font-medium text-foreground leading-tight truncate">
          {node.task.title}
        </p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full shrink-0"
            style={{ backgroundColor: borderColor }}
          />
          <span className="text-[9px] text-muted-foreground">
            {STATUS_LABELS[node.task.status]}
          </span>
        </div>
      </div>
    </foreignObject>
  );
}

// ─── Tooltip ──────────────────────────────────────────────────────────────

function GraphTooltip({ task, x, y }: { task: Task; x: number; y: number }) {
  return (
    <foreignObject
      x={x}
      y={y}
      width={240}
      height={120}
      style={{ pointerEvents: "none" }}
    >
      <div className="rounded-lg border border-border bg-popover p-3 shadow-xl">
        <p className="text-xs font-semibold text-foreground mb-1">
          {task.title}
        </p>
        <p className="text-[10px] text-muted-foreground line-clamp-2 mb-2">
          {task.description}
        </p>
        <div className="flex items-center gap-2 text-[10px]">
          <span
            className="rounded-full px-1.5 py-0.5 font-medium"
            style={{
              backgroundColor: STATUS_BG[task.status],
              color: STATUS_BORDER[task.status],
            }}
          >
            {STATUS_LABELS[task.status]}
          </span>
          {task.deps.length > 0 && (
            <span className="text-muted-foreground">
              {task.deps.length} dep{task.deps.length !== 1 ? "s" : ""}
            </span>
          )}
          {task.cost_usd != null && task.cost_usd > 0 && (
            <span className="text-emerald-400 font-mono">
              ${task.cost_usd.toFixed(2)}
            </span>
          )}
        </div>
      </div>
    </foreignObject>
  );
}

// ─── Main component ──────────────────────────────────────────────────────

export function TaskGraph({
  tasks,
  onTaskClick,
}: {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipTask, setTooltipTask] = useState<{
    task: Task;
    x: number;
    y: number;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { nodes, edges } = useMemo(() => computeLayout(tasks), [tasks]);

  // Set of node IDs connected to the hovered node
  const connectedIds = useMemo(() => {
    if (!hoveredId) return new Set<string>();
    const ids = new Set<string>([hoveredId]);
    for (const edge of edges) {
      if (edge.from === hoveredId) ids.add(edge.to);
      if (edge.to === hoveredId) ids.add(edge.from);
    }
    return ids;
  }, [hoveredId, edges]);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  // Compute SVG viewBox dimensions
  const svgW = useMemo(() => {
    if (nodes.length === 0) return 600;
    return Math.max(...nodes.map((n) => n.x + NODE_W)) + PADDING;
  }, [nodes]);

  const svgH = useMemo(() => {
    if (nodes.length === 0) return 400;
    return Math.max(...nodes.map((n) => n.y + NODE_H)) + PADDING;
  }, [nodes]);

  const handleNodeHover = useCallback(
    (id: string) => {
      setHoveredId(id);
      const node = nodeMap.get(id);
      if (node) {
        // Position tooltip to the right of the node, or left if near the edge
        const tx = node.x + NODE_W + 12;
        const ty = node.y - 10;
        setTooltipTask({ task: node.task, x: tx, y: ty });
      }
    },
    [nodeMap],
  );

  const handleNodeLeave = useCallback(() => {
    setHoveredId(null);
    setTooltipTask(null);
  }, []);

  if (tasks.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        No tasks to display
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-auto relative bg-background">
      {/* Subtle grid background */}
      <svg
        ref={svgRef}
        width={svgW}
        height={svgH}
        className="min-w-full min-h-full"
      >
        <defs>
          <pattern
            id="graph-grid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#1f2937"
              strokeWidth="0.5"
              opacity="0.3"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#graph-grid)" />

        {/* Edges */}
        {edges.map((edge) => {
          const fromNode = nodeMap.get(edge.from);
          const toNode = nodeMap.get(edge.to);
          if (!fromNode || !toNode) return null;

          const isHighlighted =
            hoveredId !== null &&
            connectedIds.has(edge.from) &&
            connectedIds.has(edge.to);

          return (
            <EdgePath
              key={edge.id}
              fromNode={fromNode}
              toNode={toNode}
              highlighted={isHighlighted}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => {
          const _isHighlighted =
            hoveredId === null || connectedIds.has(node.id);
          const isDimmed = hoveredId !== null && !connectedIds.has(node.id);

          return (
            <TaskNode
              key={node.id}
              node={node}
              highlighted={hoveredId === node.id}
              dimmed={isDimmed}
              onHover={handleNodeHover}
              onLeave={handleNodeLeave}
              onClick={onTaskClick}
            />
          );
        })}

        {/* Tooltip */}
        {tooltipTask && (
          <GraphTooltip
            task={tooltipTask.task}
            x={tooltipTask.x}
            y={tooltipTask.y}
          />
        )}
      </svg>
    </div>
  );
}
