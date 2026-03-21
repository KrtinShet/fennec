/**
 * TeamCoordinator — tracks team/agent activity, detects conflicts,
 * and provides workload distribution insights.
 */

import type { AgentRegistry } from "./agent-registry.js";

// ── Types ──────────────────────────────────────────────

export interface TeamStatus {
  members: Array<{
    name: string;
    activeProjects: string[];
    currentTasks: Array<{ id: string; title: string; project: string }>;
    agentsRunning: number;
  }>;
}

export interface ConflictWarning {
  type: "file_overlap" | "same_feature" | "blocking_dependency";
  description: string;
  parties: string[];
  suggestion: string;
}

export interface WorkloadReport {
  totalActiveAgents: number;
  totalActiveTasks: number;
  byProject: Array<{
    projectId: string;
    projectName: string;
    agentCount: number;
    taskCount: number;
  }>;
  byAgentType: Array<{
    agentType: string;
    count: number;
    avgRuntime: number;
  }>;
  isBalanced: boolean;
  imbalanceWarning?: string;
}

export interface EventBusLike {
  on(event: string, handler: (data: Record<string, unknown>) => void): void;
  emit(event: string, data: Record<string, unknown>): void;
}

export interface TeamCoordinatorDeps {
  agentRegistry: AgentRegistry;
  projectStore: {
    list(): Promise<Array<{ id: string; name: string }>>;
  };
  taskStore: {
    list(filter?: unknown): Promise<
      Array<{
        id?: string;
        title?: string;
        projectId?: string;
        status?: string;
        assignedTo?: string | null;
      }>
    >;
  };
  eventBus: EventBusLike;
}

// ── Factory ─────────────────────────────────────────────

export function createTeamCoordinator(deps: TeamCoordinatorDeps) {
  /**
   * Get an overview of who/what is working on what.
   */
  async function getTeamStatus(): Promise<TeamStatus> {
    const allAgents = deps.agentRegistry.getAll();
    const projects = await deps.projectStore.list();
    const projectNameMap = new Map<string, string>();
    for (const p of projects) {
      projectNameMap.set(p.id, p.name);
    }

    // Group agents by type (as "team member" proxy)
    const memberMap = new Map<
      string,
      {
        activeProjects: Set<string>;
        currentTasks: Array<{ id: string; title: string; project: string }>;
        agentsRunning: number;
      }
    >();

    const activeAgents = allAgents.filter(
      (a) =>
        a.status === "active" ||
        a.status === "idle" ||
        a.status === "spawning",
    );

    for (const agent of activeAgents) {
      const name = agent.agentType;
      const existing = memberMap.get(name) ?? {
        activeProjects: new Set<string>(),
        currentTasks: [],
        agentsRunning: 0,
      };

      existing.activeProjects.add(agent.projectId);
      existing.currentTasks.push({
        id: agent.taskId,
        title: agent.taskId, // Best we have without fetching task
        project: projectNameMap.get(agent.projectId) ?? agent.projectId,
      });
      existing.agentsRunning += 1;

      memberMap.set(name, existing);
    }

    const members = Array.from(memberMap.entries()).map(([name, data]) => ({
      name,
      activeProjects: Array.from(data.activeProjects),
      currentTasks: data.currentTasks,
      agentsRunning: data.agentsRunning,
    }));

    return { members };
  }

  /**
   * Detect potential conflicts between concurrent agents.
   */
  async function detectConflicts(): Promise<ConflictWarning[]> {
    const warnings: ConflictWarning[] = [];
    const projects = await deps.projectStore.list();

    for (const project of projects) {
      // File overlap conflicts
      const conflictingFiles = deps.agentRegistry.getConflictingFiles(
        project.id,
      );

      for (const [file, sessionIds] of conflictingFiles) {
        warnings.push({
          type: "file_overlap",
          description: `File "${file}" in project "${project.name}" is being modified by ${sessionIds.length} agents simultaneously.`,
          parties: sessionIds,
          suggestion: `Consider pausing one agent or coordinating changes to avoid merge conflicts on ${file}.`,
        });
      }

      // Same-feature conflicts: agents working on the same project area
      const projectAgents = deps.agentRegistry.getByProject(project.id);
      const activeProjectAgents = projectAgents.filter(
        (a) => a.status === "active" || a.status === "idle",
      );

      if (activeProjectAgents.length > 3) {
        warnings.push({
          type: "same_feature",
          description: `Project "${project.name}" has ${activeProjectAgents.length} active agents. This may cause coordination overhead.`,
          parties: activeProjectAgents.map((a) => a.sessionId),
          suggestion: `Consider reducing concurrent agents on "${project.name}" or splitting work into separate branches.`,
        });
      }
    }

    // Check for blocking dependencies via tasks
    try {
      const tasks = await deps.taskStore.list({ status: "blocked" });
      for (const task of tasks) {
        if (task.id && task.title && task.projectId) {
          const projectName =
            projects.find((p) => p.id === task.projectId)?.name ??
            task.projectId;
          warnings.push({
            type: "blocking_dependency",
            description: `Task "${task.title}" in "${projectName}" is blocked.`,
            parties: [task.id],
            suggestion: `Resolve blocking dependencies for "${task.title}" to unblock downstream work.`,
          });
        }
      }
    } catch {
      // Task store may not support status filter; non-fatal
    }

    return warnings;
  }

  /**
   * Get workload distribution across projects and agent types.
   */
  async function getWorkloadDistribution(): Promise<WorkloadReport> {
    const allAgents = deps.agentRegistry.getAll();
    const projects = await deps.projectStore.list();
    const projectNameMap = new Map<string, string>();
    for (const p of projects) {
      projectNameMap.set(p.id, p.name);
    }

    const activeAgents = allAgents.filter(
      (a) =>
        a.status === "active" ||
        a.status === "idle" ||
        a.status === "spawning",
    );

    // By project
    const projectCounts = new Map<
      string,
      { agentCount: number; taskIds: Set<string> }
    >();
    for (const agent of activeAgents) {
      const existing = projectCounts.get(agent.projectId) ?? {
        agentCount: 0,
        taskIds: new Set<string>(),
      };
      existing.agentCount += 1;
      existing.taskIds.add(agent.taskId);
      projectCounts.set(agent.projectId, existing);
    }

    const byProject = Array.from(projectCounts.entries()).map(
      ([projectId, data]) => ({
        projectId,
        projectName: projectNameMap.get(projectId) ?? "Unknown",
        agentCount: data.agentCount,
        taskCount: data.taskIds.size,
      }),
    );

    // By agent type
    const agentTypeCounts = new Map<
      string,
      { count: number; totalRuntime: number }
    >();
    const now = Date.now();
    for (const agent of activeAgents) {
      const existing = agentTypeCounts.get(agent.agentType) ?? {
        count: 0,
        totalRuntime: 0,
      };
      existing.count += 1;
      existing.totalRuntime += now - agent.startedAt.getTime();
      agentTypeCounts.set(agent.agentType, existing);
    }

    const byAgentType = Array.from(agentTypeCounts.entries()).map(
      ([agentType, data]) => ({
        agentType,
        count: data.count,
        avgRuntime: data.count > 0 ? data.totalRuntime / data.count : 0,
      }),
    );

    // Check for imbalance
    const agentCounts = byProject.map((p) => p.agentCount);
    let isBalanced = true;
    let imbalanceWarning: string | undefined;

    if (agentCounts.length > 1) {
      const max = Math.max(...agentCounts);
      const min = Math.min(...agentCounts);
      if (max > 0 && min === 0) {
        isBalanced = false;
        const overloaded = byProject.find((p) => p.agentCount === max);
        const idle = byProject.find((p) => p.agentCount === min);
        if (overloaded && idle) {
          imbalanceWarning = `"${overloaded.projectName}" has ${max} agents while "${idle.projectName}" has none.`;
        }
      } else if (max > 3 * min && min > 0) {
        isBalanced = false;
        imbalanceWarning = `Agent distribution is uneven (${min}-${max} per project).`;
      }
    }

    // Count total active tasks from unique task IDs
    const allTaskIds = new Set<string>();
    for (const agent of activeAgents) {
      allTaskIds.add(agent.taskId);
    }

    return {
      totalActiveAgents: activeAgents.length,
      totalActiveTasks: allTaskIds.size,
      byProject,
      byAgentType,
      isBalanced,
      imbalanceWarning,
    };
  }

  return { getTeamStatus, detectConflicts, getWorkloadDistribution };
}

export type TeamCoordinator = ReturnType<typeof createTeamCoordinator>;
