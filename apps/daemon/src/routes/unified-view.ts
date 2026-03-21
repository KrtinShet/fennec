/**
 * UnifiedView routes — aggregate data across all projects.
 *
 * GET /api/unified/status    — Cross-project status summary
 * GET /api/unified/roadmap   — Aggregated roadmap from all project DNAs
 * GET /api/unified/tasks     — All tasks across all projects with filters
 * GET /api/unified/agents    — All active agents across all projects
 * GET /api/unified/health    — Health score per project
 */

import { Hono } from "hono";
import type {
  DNAStore,
  ProjectDNARecord,
} from "../stores/dna-store.js";

// ── Types ──────────────────────────────────────────────

export interface UnifiedProjectRecord {
  id: string;
  name: string;
  repoPath: string;
  description: string | null;
  config: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UnifiedTaskRecord {
  id: string;
  projectId: string;
  title: string;
  status: string;
  priority: string;
}

export interface UnifiedAgentRecord {
  id: string;
  projectId: string;
  status: string;
  taskId: string | null;
}

export interface UnifiedViewDeps {
  projectStore: {
    listProjects(): Promise<UnifiedProjectRecord[]>;
    getProject(id: string): Promise<UnifiedProjectRecord | null>;
  };
  taskStore: {
    listTasks(filter?: { projectId?: string; status?: string }): Promise<UnifiedTaskRecord[]>;
  };
  agentStore: {
    listSessions(): Promise<UnifiedAgentRecord[]>;
  };
  dnaStore: DNAStore;
}

// ── Helpers ────────────────────────────────────────────

interface HealthScore {
  projectId: string;
  projectName: string;
  score: number; // 0-100
  factors: {
    hasDna: boolean;
    dnaStatus: string;
    openTasks: number;
    failedTasks: number;
    activeAgents: number;
  };
}

function computeHealthScore(
  project: UnifiedProjectRecord,
  dna: ProjectDNARecord | null,
  tasks: UnifiedTaskRecord[],
  agents: UnifiedAgentRecord[],
): HealthScore {
  let score = 50; // baseline

  const hasDna = !!dna;
  const dnaStatus = dna?.status ?? "missing";

  if (hasDna) score += 15;
  if (dnaStatus === "active") score += 10;

  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const openTasks = projectTasks.filter((t) => t.status === "open").length;
  const failedTasks = projectTasks.filter((t) => t.status === "failed").length;
  const completedTasks = projectTasks.filter((t) => t.status === "completed").length;

  // Completion ratio boosts score
  const total = projectTasks.length;
  if (total > 0) {
    const completionRatio = completedTasks / total;
    score += Math.round(completionRatio * 15);
  }

  // Failed tasks reduce score
  score -= Math.min(failedTasks * 5, 20);

  const projectAgents = agents.filter((a) => a.projectId === project.id);
  const activeAgents = projectAgents.filter(
    (a) => a.status === "running",
  ).length;

  // Active agents indicate good progress
  if (activeAgents > 0) score += 5;

  // Clamp to 0-100
  score = Math.max(0, Math.min(100, score));

  return {
    projectId: project.id,
    projectName: project.name,
    score,
    factors: {
      hasDna,
      dnaStatus,
      openTasks,
      failedTasks,
      activeAgents,
    },
  };
}

// ── Route factory ──────────────────────────────────────

export function unifiedViewRoutes(deps: UnifiedViewDeps): Hono {
  const { projectStore, taskStore, agentStore, dnaStore } = deps;

  const app = new Hono();

  // GET /api/unified/status — Cross-project status summary
  app.get("/api/unified/status", async (c) => {
    const [projects, tasks, agents] = await Promise.all([
      projectStore.listProjects(),
      taskStore.listTasks(),
      agentStore.listSessions(),
    ]);

    const tasksByStatus: Record<string, number> = {};
    for (const task of tasks) {
      tasksByStatus[task.status] = (tasksByStatus[task.status] ?? 0) + 1;
    }

    const activeAgents = agents.filter((a) => a.status === "running").length;

    return c.json({
      totalProjects: projects.length,
      totalTasks: tasks.length,
      tasksByStatus,
      totalAgents: agents.length,
      activeAgents,
    });
  });

  // GET /api/unified/roadmap — Aggregated roadmap from all project DNAs
  app.get("/api/unified/roadmap", async (c) => {
    const projects = await projectStore.listProjects();
    const roadmapEntries: Array<{
      projectId: string;
      projectName: string;
      dnaStatus: string;
      stack: string[];
      conventions: Record<string, unknown>;
    }> = [];

    for (const project of projects) {
      const dna = await dnaStore.get(project.id);
      roadmapEntries.push({
        projectId: project.id,
        projectName: project.name,
        dnaStatus: dna?.status ?? "missing",
        stack: dna?.stack ?? [],
        conventions: dna?.conventions ?? {},
      });
    }

    return c.json({ projects: roadmapEntries });
  });

  // GET /api/unified/tasks — All tasks across all projects with filters
  app.get("/api/unified/tasks", async (c) => {
    const status = c.req.query("status");
    const projectId = c.req.query("projectId");
    const priority = c.req.query("priority");

    const filter: { projectId?: string; status?: string } = {};
    if (projectId) filter.projectId = projectId;
    if (status) filter.status = status;

    let tasks = await taskStore.listTasks(filter);

    // Additional client-side filter for priority (if store doesn't support it)
    if (priority) {
      tasks = tasks.filter((t) => t.priority === priority);
    }

    return c.json({ tasks, total: tasks.length });
  });

  // GET /api/unified/agents — All active agents across all projects
  app.get("/api/unified/agents", async (c) => {
    const agents = await agentStore.listSessions();
    const statusFilter = c.req.query("status");
    const filtered = statusFilter
      ? agents.filter((a) => a.status === statusFilter)
      : agents;

    return c.json({ agents: filtered, total: filtered.length });
  });

  // GET /api/unified/health — Health score per project
  app.get("/api/unified/health", async (c) => {
    const [projects, tasks, agents] = await Promise.all([
      projectStore.listProjects(),
      taskStore.listTasks(),
      agentStore.listSessions(),
    ]);

    const healthScores: HealthScore[] = [];

    for (const project of projects) {
      const dna = await dnaStore.get(project.id);
      const score = computeHealthScore(project, dna, tasks, agents);
      healthScores.push(score);
    }

    const averageScore =
      healthScores.length > 0
        ? Math.round(
            healthScores.reduce((sum, h) => sum + h.score, 0) /
              healthScores.length,
          )
        : 0;

    return c.json({ projects: healthScores, averageScore });
  });

  return app;
}
