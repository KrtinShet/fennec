import { describe, it, expect, beforeEach } from "vitest";
import {
  unifiedViewRoutes,
  type UnifiedViewDeps,
  type UnifiedProjectRecord,
  type UnifiedTaskRecord,
  type UnifiedAgentRecord,
} from "./unified-view.js";
import type { ProjectDNARecord } from "../stores/dna-store.js";

// ── Helpers ────────────────────────────────────────────

function makeProject(overrides?: Partial<UnifiedProjectRecord>): UnifiedProjectRecord {
  return {
    id: "p1",
    name: "test-project",
    repoPath: "/tmp/test",
    description: null,
    config: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeTask(overrides?: Partial<UnifiedTaskRecord>): UnifiedTaskRecord {
  return {
    id: "t1",
    projectId: "p1",
    title: "Test task",
    status: "open",
    priority: "medium",
    ...overrides,
  };
}

function makeAgent(overrides?: Partial<UnifiedAgentRecord>): UnifiedAgentRecord {
  return {
    id: "a1",
    projectId: "p1",
    status: "running",
    taskId: "t1",
    ...overrides,
  };
}

function makeDnaRecord(
  projectId: string,
  overrides?: Partial<ProjectDNARecord>,
): ProjectDNARecord {
  return {
    id: `dna-${projectId}`,
    projectId,
    name: `project-${projectId}`,
    description: null,
    stack: ["typescript"],
    packageManager: "pnpm",
    testFramework: "vitest",
    buildTool: "tsc",
    language: "typescript",
    monorepo: false,
    conventions: {},
    status: "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeDeps(overrides?: Partial<UnifiedViewDeps>): UnifiedViewDeps {
  return {
    projectStore: {
      listProjects: async () => [],
      getProject: async () => null,
    },
    taskStore: {
      listTasks: async () => [],
    },
    agentStore: {
      listSessions: async () => [],
    },
    dnaStore: {
      get: async () => null,
      upsert: async (data) => makeDnaRecord(data.projectId),
      updateStatus: async () => null,
      delete: async () => false,
      listDecisions: async () => [],
      addDecision: async () => ({
        id: "d-1",
        dnaId: "dna-1",
        title: "",
        rationale: null,
        category: null,
        pinned: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
      updateDecision: async () => null,
      deleteDecision: async () => false,
      pinDecision: async () => null,
    },
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────

describe("GET /api/unified/status", () => {
  it("returns cross-project status summary", async () => {
    const projects = [makeProject({ id: "p1" }), makeProject({ id: "p2", name: "project-2" })];
    const tasks = [
      makeTask({ id: "t1", status: "open" }),
      makeTask({ id: "t2", status: "completed" }),
      makeTask({ id: "t3", status: "open" }),
    ];
    const agents = [
      makeAgent({ id: "a1", status: "running" }),
      makeAgent({ id: "a2", status: "idle" }),
    ];

    const app = unifiedViewRoutes(
      makeDeps({
        projectStore: {
          listProjects: async () => projects,
          getProject: async (id) => projects.find((p) => p.id === id) ?? null,
        },
        taskStore: { listTasks: async () => tasks },
        agentStore: { listSessions: async () => agents },
      }),
    );

    const res = await app.request("/api/unified/status");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalProjects).toBe(2);
    expect(body.totalTasks).toBe(3);
    expect(body.tasksByStatus.open).toBe(2);
    expect(body.tasksByStatus.completed).toBe(1);
    expect(body.totalAgents).toBe(2);
    expect(body.activeAgents).toBe(1);
  });

  it("handles empty state", async () => {
    const app = unifiedViewRoutes(makeDeps());
    const res = await app.request("/api/unified/status");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalProjects).toBe(0);
    expect(body.totalTasks).toBe(0);
    expect(body.activeAgents).toBe(0);
  });
});

describe("GET /api/unified/roadmap", () => {
  it("returns aggregated roadmap from project DNAs", async () => {
    const projects = [
      makeProject({ id: "p1", name: "project-a" }),
      makeProject({ id: "p2", name: "project-b" }),
    ];

    const dnaMap = new Map<string, ProjectDNARecord>();
    dnaMap.set("p1", makeDnaRecord("p1", { stack: ["typescript", "react"] }));

    const app = unifiedViewRoutes(
      makeDeps({
        projectStore: {
          listProjects: async () => projects,
          getProject: async (id) => projects.find((p) => p.id === id) ?? null,
        },
        dnaStore: {
          ...makeDeps().dnaStore,
          get: async (projectId: string) => dnaMap.get(projectId) ?? null,
        },
      }),
    );

    const res = await app.request("/api/unified/roadmap");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.projects).toHaveLength(2);
    expect(body.projects[0].projectName).toBe("project-a");
    expect(body.projects[0].dnaStatus).toBe("active");
    expect(body.projects[0].stack).toContain("typescript");
    expect(body.projects[1].dnaStatus).toBe("missing");
  });
});

describe("GET /api/unified/tasks", () => {
  it("returns all tasks", async () => {
    const tasks = [
      makeTask({ id: "t1", projectId: "p1" }),
      makeTask({ id: "t2", projectId: "p2" }),
    ];

    const app = unifiedViewRoutes(
      makeDeps({
        taskStore: { listTasks: async () => tasks },
      }),
    );

    const res = await app.request("/api/unified/tasks");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.tasks).toHaveLength(2);
    expect(body.total).toBe(2);
  });

  it("filters tasks by priority query param", async () => {
    const tasks = [
      makeTask({ id: "t1", priority: "high" }),
      makeTask({ id: "t2", priority: "low" }),
      makeTask({ id: "t3", priority: "high" }),
    ];

    const app = unifiedViewRoutes(
      makeDeps({
        taskStore: { listTasks: async () => tasks },
      }),
    );

    const res = await app.request("/api/unified/tasks?priority=high");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.tasks).toHaveLength(2);
    expect(body.total).toBe(2);
    expect(body.tasks.every((t: UnifiedTaskRecord) => t.priority === "high")).toBe(true);
  });
});

describe("GET /api/unified/agents", () => {
  it("returns all agents", async () => {
    const agents = [
      makeAgent({ id: "a1", status: "running" }),
      makeAgent({ id: "a2", status: "idle" }),
    ];

    const app = unifiedViewRoutes(
      makeDeps({
        agentStore: { listSessions: async () => agents },
      }),
    );

    const res = await app.request("/api/unified/agents");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.agents).toHaveLength(2);
    expect(body.total).toBe(2);
  });

  it("filters agents by status query param", async () => {
    const agents = [
      makeAgent({ id: "a1", status: "running" }),
      makeAgent({ id: "a2", status: "idle" }),
      makeAgent({ id: "a3", status: "running" }),
    ];

    const app = unifiedViewRoutes(
      makeDeps({
        agentStore: { listSessions: async () => agents },
      }),
    );

    const res = await app.request("/api/unified/agents?status=running");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.agents).toHaveLength(2);
    expect(body.total).toBe(2);
  });
});

describe("GET /api/unified/health", () => {
  it("returns health scores for all projects", async () => {
    const projects = [
      makeProject({ id: "p1", name: "healthy-project" }),
      makeProject({ id: "p2", name: "unhealthy-project" }),
    ];

    const tasks = [
      makeTask({ id: "t1", projectId: "p1", status: "completed" }),
      makeTask({ id: "t2", projectId: "p1", status: "completed" }),
      makeTask({ id: "t3", projectId: "p2", status: "failed" }),
      makeTask({ id: "t4", projectId: "p2", status: "failed" }),
    ];

    const agents = [
      makeAgent({ id: "a1", projectId: "p1", status: "running" }),
    ];

    const dnaMap = new Map<string, ProjectDNARecord>();
    dnaMap.set("p1", makeDnaRecord("p1"));

    const app = unifiedViewRoutes(
      makeDeps({
        projectStore: {
          listProjects: async () => projects,
          getProject: async (id) => projects.find((p) => p.id === id) ?? null,
        },
        taskStore: { listTasks: async () => tasks },
        agentStore: { listSessions: async () => agents },
        dnaStore: {
          ...makeDeps().dnaStore,
          get: async (projectId: string) => dnaMap.get(projectId) ?? null,
        },
      }),
    );

    const res = await app.request("/api/unified/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.projects).toHaveLength(2);

    // p1 should have higher score (has DNA, completed tasks, active agent)
    const p1Score = body.projects.find((p: { projectId: string }) => p.projectId === "p1");
    const p2Score = body.projects.find((p: { projectId: string }) => p.projectId === "p2");
    expect(p1Score.score).toBeGreaterThan(p2Score.score);
    expect(p1Score.factors.hasDna).toBe(true);
    expect(p2Score.factors.hasDna).toBe(false);

    expect(typeof body.averageScore).toBe("number");
    expect(body.averageScore).toBeGreaterThan(0);
  });

  it("returns averageScore 0 when no projects", async () => {
    const app = unifiedViewRoutes(makeDeps());
    const res = await app.request("/api/unified/health");
    const body = await res.json();
    expect(body.averageScore).toBe(0);
    expect(body.projects).toHaveLength(0);
  });
});
