"use client";

import { useState, useCallback, useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
  type NodeMouseHandler,
  Position,
  MarkerType,
  Handle,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useProjects, useTasks } from "@/hooks/use-queries";
import { Card, Badge, EmptyState, Skeleton, SectionHeader } from "@/components/ui";
import type { Project, Task } from "@/lib/types";

/* ─── Custom Node ───────────────────────────────────────── */

interface ProjectNodeData {
  label: string;
  taskCount: number;
  agentCount: number;
  isSelected: boolean;
  isImpacted: boolean;
  isDependency: boolean;
  [key: string]: unknown;
}

function ProjectNode({ data }: { data: ProjectNodeData }) {
  const borderColor = data.isSelected
    ? "border-teal-500 shadow-lg shadow-teal-500/20"
    : data.isImpacted
    ? "border-fennec-red-400/60 shadow-md shadow-fennec-red-400/10"
    : data.isDependency
    ? "border-violet-400/60 shadow-md shadow-violet-400/10"
    : "border-border-default";

  const bgColor = data.isSelected
    ? "bg-teal-500/10"
    : data.isImpacted
    ? "bg-fennec-red-500/5"
    : data.isDependency
    ? "bg-violet-500/5"
    : "bg-bg-surface";

  return (
    <>
      <Handle type="target" position={Position.Top} className="!bg-border-default !w-2 !h-2" />
      <div
        className={`rounded-xl border-2 px-4 py-3 min-w-[160px] transition-all duration-200 ${borderColor} ${bgColor}`}
      >
        <p className="text-sm font-semibold text-text-primary truncate">{data.label}</p>
        <div className="mt-1.5 flex items-center gap-3">
          <span className="text-[10px] text-text-muted">
            {data.taskCount} task{data.taskCount !== 1 ? "s" : ""}
          </span>
        </div>
        {data.isImpacted && (
          <div className="mt-1">
            <Badge variant="red" size="sm">impacted</Badge>
          </div>
        )}
        {data.isDependency && (
          <div className="mt-1">
            <Badge variant="outline" size="sm">dependency</Badge>
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-border-default !w-2 !h-2" />
    </>
  );
}

const nodeTypes = { project: ProjectNode };

/* ─── Build Graph ───────────────────────────────────────── */

function buildGraph(
  projects: Project[],
  tasks: Task[],
  selectedId: string | null,
): { nodes: Node<ProjectNodeData>[]; edges: Edge[] } {
  // Build a simple dependency graph from task references.
  // Two projects are connected if tasks in one project reference the other project.
  const projectTaskMap = new Map<string, Task[]>();
  for (const task of tasks) {
    const existing = projectTaskMap.get(task.projectId) ?? [];
    existing.push(task);
    projectTaskMap.set(task.projectId, existing);
  }

  // Infer cross-project edges from tasks that mention other project IDs in their description
  const edges: Edge[] = [];
  const edgeSet = new Set<string>();

  for (const project of projects) {
    const projectTasks = projectTaskMap.get(project.id) ?? [];
    for (const task of projectTasks) {
      const desc = (task.description ?? "") + " " + task.title;
      for (const other of projects) {
        if (other.id === project.id) continue;
        // Check if task mentions other project name (case insensitive)
        if (desc.toLowerCase().includes(other.name.toLowerCase())) {
          const edgeId = `${project.id}->${other.id}`;
          if (!edgeSet.has(edgeId)) {
            edgeSet.add(edgeId);
            edges.push({
              id: edgeId,
              source: project.id,
              target: other.id,
              markerEnd: { type: MarkerType.ArrowClosed },
              style: { stroke: "var(--border-default)" },
              label: "depends on",
              labelStyle: { fontSize: 10, fill: "var(--text-muted)" },
            });
          }
        }
      }
    }
  }

  // Find impacted/dependency sets
  const dependents = new Set<string>();
  const dependencies = new Set<string>();

  if (selectedId) {
    // Find direct dependents (projects that depend on selectedId)
    for (const edge of edges) {
      if (edge.target === selectedId) {
        dependents.add(edge.source);
      }
      if (edge.source === selectedId) {
        dependencies.add(edge.target);
      }
    }
  }

  // Arrange nodes in a grid
  const cols = Math.max(2, Math.ceil(Math.sqrt(projects.length)));
  const nodes: Node<ProjectNodeData>[] = projects.map((project, i) => {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const projectTasks = projectTaskMap.get(project.id) ?? [];

    return {
      id: project.id,
      type: "project",
      position: { x: col * 240 + 50, y: row * 180 + 50 },
      data: {
        label: project.name,
        taskCount: projectTasks.length,
        agentCount: 0,
        isSelected: project.id === selectedId,
        isImpacted: dependents.has(project.id),
        isDependency: dependencies.has(project.id),
      },
    };
  });

  return { nodes, edges };
}

/* ─── Impact Detail Panel ───────────────────────────────── */

function ImpactDetail({
  project,
  tasks,
  dependentCount,
  dependencyCount,
}: {
  project: Project;
  tasks: Task[];
  dependentCount: number;
  dependencyCount: number;
}) {
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const inProgress = projectTasks.filter((t) => t.status === "in_progress");

  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-text-primary">{project.name}</h3>
      <p className="mt-1 text-xs text-text-muted font-mono">{project.repoPath}</p>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Total Tasks</span>
          <p className="text-lg font-semibold text-text-primary tabular-nums">{projectTasks.length}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">In Progress</span>
          <p className="text-lg font-semibold text-teal-400 tabular-nums">{inProgress.length}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Dependents</span>
          <p className="text-lg font-semibold text-fennec-red-400 tabular-nums">{dependentCount}</p>
        </div>
        <div>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">Dependencies</span>
          <p className="text-lg font-semibold text-violet-400 tabular-nums">{dependencyCount}</p>
        </div>
      </div>

      {dependentCount > 0 && (
        <div className="mt-3 rounded-lg border border-fennec-red-500/20 bg-fennec-red-500/5 px-3 py-2">
          <p className="text-[11px] text-fennec-red-300">
            If this project changes, {dependentCount} other project{dependentCount !== 1 ? "s" : ""} may be affected.
          </p>
        </div>
      )}
    </Card>
  );
}

/* ─── Impact Graph Page ─────────────────────────────────── */

export default function ImpactGraphPage() {
  const { data: projects, isLoading: projectsLoading } = useProjects();
  const { data: tasks, isLoading: tasksLoading } = useTasks();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const projectList = projects ?? [];
  const taskList = tasks ?? [];

  const { nodes, edges } = useMemo(
    () => buildGraph(projectList, taskList, selectedProjectId),
    [projectList, taskList, selectedProjectId],
  );

  const selectedProject = projectList.find((p) => p.id === selectedProjectId);

  const dependentCount = useMemo(() => {
    if (!selectedProjectId) return 0;
    return edges.filter((e) => e.target === selectedProjectId).length;
  }, [edges, selectedProjectId]);

  const dependencyCount = useMemo(() => {
    if (!selectedProjectId) return 0;
    return edges.filter((e) => e.source === selectedProjectId).length;
  }, [edges, selectedProjectId]);

  const onNodeClick: NodeMouseHandler<Node<ProjectNodeData>> = useCallback((_event, node) => {
    setSelectedProjectId((prev) => (prev === node.id ? null : node.id));
  }, []);

  const isLoading = projectsLoading || tasksLoading;

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <SectionHeader title="Impact Graph" />
        <Skeleton className="h-[500px] w-full rounded-xl" />
      </div>
    );
  }

  if (projectList.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto p-6">
        <SectionHeader title="Impact Graph" />
        <EmptyState
          title="No projects"
          description="Add projects to see their dependency graph and impact analysis."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden p-6 space-y-4">
      <SectionHeader
        title="Impact Graph"
        count={projectList.length}
      />

      <p className="text-xs text-text-muted">
        Click a project node to see its dependencies and impact. Impacted projects are highlighted in red, dependencies in purple.
      </p>

      <div className="flex flex-1 gap-4 min-h-0">
        {/* Graph */}
        <div className="flex-1 rounded-xl border border-border-default overflow-hidden bg-bg-sunken">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={onNodeClick}
            fitView
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={24} size={1} />
            <Controls />
          </ReactFlow>
        </div>

        {/* Detail panel */}
        {selectedProject && (
          <div className="w-72 shrink-0">
            <ImpactDetail
              project={selectedProject}
              tasks={taskList}
              dependentCount={dependentCount}
              dependencyCount={dependencyCount}
            />
          </div>
        )}
      </div>
    </div>
  );
}
