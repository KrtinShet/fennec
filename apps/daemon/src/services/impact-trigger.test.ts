import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createImpactTrigger,
  type ImpactTriggerDeps,
  type ProjectForTrigger,
} from "./impact-trigger.js";
import type { ImpactGraph, ImpactAnalysis } from "./impact-graph.js";
import { EventBus } from "@fennec/core";
import pino from "pino";

// ── Helpers ────────────────────────────────────────────

function makeLogger() {
  return pino({ level: "silent" });
}

function makeImpactAnalysis(overrides?: Partial<ImpactAnalysis>): ImpactAnalysis {
  return {
    sourceProjectId: "p1",
    changedFiles: ["src/lib/utils.ts"],
    affectedProjects: [],
    totalAffected: 0,
    riskLevel: "low",
    ...overrides,
  };
}

function makeMockImpactGraph(analysis: ImpactAnalysis): ImpactGraph {
  return {
    analyzeImpact: vi.fn().mockResolvedValue(analysis),
    buildGraph: vi.fn().mockResolvedValue({ nodes: [], edges: [] }),
    detectDependencies: vi.fn().mockResolvedValue([]),
    autoWire: vi.fn(),
  } as unknown as ImpactGraph;
}

function makeProjectStore(
  projects: ProjectForTrigger[],
): ImpactTriggerDeps["projectStore"] {
  return {
    async get(id: string) {
      return projects.find((p) => p.id === id) ?? null;
    },
  };
}

function makeTaskStore(): {
  store: ImpactTriggerDeps["taskStore"];
  created: Array<{ data: unknown; id: string }>;
} {
  const created: Array<{ data: unknown; id: string }> = [];
  let nextId = 1;
  return {
    store: {
      async create(data: unknown) {
        const id = `task-${nextId++}`;
        created.push({ data, id });
        return { id };
      },
    },
    created,
  };
}

// ── Tests ─────────────────────────────────────────────

describe("createImpactTrigger", () => {
  let eventBus: EventBus;

  beforeEach(() => {
    eventBus = new EventBus();
  });

  it("returns empty results when no projects are affected", async () => {
    const analysis = makeImpactAnalysis({ affectedProjects: [] });
    const { store, created } = makeTaskStore();

    const trigger = createImpactTrigger({
      impactGraph: makeMockImpactGraph(analysis),
      projectStore: makeProjectStore([]),
      taskStore: store,
      eventBus,
      log: makeLogger(),
    });

    const result = await trigger.checkAndTrigger("p1", ["src/lib.ts"]);
    expect(result.testResults).toEqual([]);
    expect(result.tasksCreated).toEqual([]);
    expect(created).toHaveLength(0);
  });

  it("runs tests and creates task on failure", async () => {
    const analysis = makeImpactAnalysis({
      affectedProjects: [
        { projectId: "p2", depth: 1, path: ["p1", "p2"] },
      ],
      totalAffected: 1,
      riskLevel: "medium",
    });

    const projects: ProjectForTrigger[] = [
      { id: "p1", name: "core-lib", repoPath: "/tmp", config: null },
      {
        id: "p2",
        name: "web-app",
        repoPath: "/tmp",
        config: { testCommand: "echo test-fail && exit 1" },
      },
    ];

    const { store, created } = makeTaskStore();

    const trigger = createImpactTrigger({
      impactGraph: makeMockImpactGraph(analysis),
      projectStore: makeProjectStore(projects),
      taskStore: store,
      eventBus,
      log: makeLogger(),
    });

    const result = await trigger.checkAndTrigger("p1", ["src/utils.ts"]);

    // Tests ran on p2
    expect(result.testResults).toHaveLength(1);
    expect(result.testResults[0]!.projectId).toBe("p2");
    expect(result.testResults[0]!.passed).toBe(false);

    // A fix task was created
    expect(created).toHaveLength(1);
    expect(result.tasksCreated).toHaveLength(1);
  });

  it("does not create task when tests pass", async () => {
    const analysis = makeImpactAnalysis({
      affectedProjects: [
        { projectId: "p2", depth: 1, path: ["p1", "p2"] },
      ],
      totalAffected: 1,
      riskLevel: "low",
    });

    const projects: ProjectForTrigger[] = [
      { id: "p1", name: "core-lib", repoPath: "/tmp", config: null },
      {
        id: "p2",
        name: "web-app",
        repoPath: "/tmp",
        config: { testCommand: "echo tests-pass" },
      },
    ];

    const { store, created } = makeTaskStore();

    const trigger = createImpactTrigger({
      impactGraph: makeMockImpactGraph(analysis),
      projectStore: makeProjectStore(projects),
      taskStore: store,
      eventBus,
      log: makeLogger(),
    });

    const result = await trigger.checkAndTrigger("p1", ["src/utils.ts"]);

    expect(result.testResults).toHaveLength(1);
    expect(result.testResults[0]!.passed).toBe(true);
    expect(created).toHaveLength(0);
    expect(result.tasksCreated).toHaveLength(0);
  });

  it("runProjectTests returns error for unknown project", async () => {
    const { store } = makeTaskStore();

    const trigger = createImpactTrigger({
      impactGraph: makeMockImpactGraph(makeImpactAnalysis()),
      projectStore: makeProjectStore([]),
      taskStore: store,
      eventBus,
      log: makeLogger(),
    });

    const result = await trigger.runProjectTests("unknown");
    expect(result.passed).toBe(false);
    expect(result.error).toBe("Project not found");
  });

  it("autoWire subscribes to events without errors", () => {
    const { store } = makeTaskStore();

    const trigger = createImpactTrigger({
      impactGraph: makeMockImpactGraph(makeImpactAnalysis()),
      projectStore: makeProjectStore([]),
      taskStore: store,
      eventBus,
      log: makeLogger(),
    });

    expect(() => trigger.autoWire()).not.toThrow();
  });
});
