import { describe, it, expect } from "vitest";
import {
  detectOverlaps,
  hasCycles,
  findDanglingDeps,
  validateDecomposition,
  extractJson,
  createTaskDecomposer,
  type PlannedTask,
  type DecompositionPlan,
  type DecomposerTaskStore,
  type DecomposerTaskGroupStore,
  type DecomposerDecisionStore,
  type DecomposerProjectStore,
} from "./task-decomposer.js";
import { PluginLoader } from "@fennec/core";

// ── Helpers ────────────────────────────────────────────

function makeTask(overrides: Partial<PlannedTask> & { id: string }): PlannedTask {
  return {
    title: `Task ${overrides.id}`,
    description: "Description",
    priority: "medium",
    acceptanceCriteria: "It works",
    fileScope: ["src/"],
    dependsOn: [],
    parallelGroup: 1,
    ...overrides,
  };
}

// ── detectOverlaps ─────────────────────────────────────

describe("detectOverlaps", () => {
  it("detects no overlaps when scopes are disjoint", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/services/"] }),
      makeTask({ id: "t2", fileScope: ["src/routes/"] }),
      makeTask({ id: "t3", fileScope: ["packages/core/"] }),
    ];
    expect(detectOverlaps(tasks)).toEqual([]);
  });

  it("detects overlap when one scope is prefix of another", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/"] }),
      makeTask({ id: "t2", fileScope: ["src/services/"] }),
    ];
    const overlaps = detectOverlaps(tasks);
    expect(overlaps).toHaveLength(1);
    expect(overlaps[0]!.taskA).toBe("t1");
    expect(overlaps[0]!.taskB).toBe("t2");
  });

  it("detects overlap when scopes are identical", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/services/auth.ts"] }),
      makeTask({ id: "t2", fileScope: ["src/services/auth.ts"] }),
    ];
    expect(detectOverlaps(tasks)).toHaveLength(1);
  });

  it("handles multiple scopes per task", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/a/", "src/b/"] }),
      makeTask({ id: "t2", fileScope: ["src/c/", "src/b/nested/"] }),
    ];
    // src/b/ overlaps with src/b/nested/
    const overlaps = detectOverlaps(tasks);
    expect(overlaps.length).toBeGreaterThanOrEqual(1);
  });

  it("handles trailing slashes consistently", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/services"] }),
      makeTask({ id: "t2", fileScope: ["src/services/"] }),
    ];
    // Both normalize to src/services/ — should overlap
    expect(detectOverlaps(tasks)).toHaveLength(1);
  });
});

// ── hasCycles ──────────────────────────────────────────

describe("hasCycles", () => {
  it("returns false for no dependencies", () => {
    const tasks = [
      makeTask({ id: "t1" }),
      makeTask({ id: "t2" }),
    ];
    expect(hasCycles(tasks)).toBe(false);
  });

  it("returns false for a valid DAG", () => {
    const tasks = [
      makeTask({ id: "t1" }),
      makeTask({ id: "t2", dependsOn: ["t1"] }),
      makeTask({ id: "t3", dependsOn: ["t1", "t2"] }),
    ];
    expect(hasCycles(tasks)).toBe(false);
  });

  it("detects a direct cycle", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["t2"] }),
      makeTask({ id: "t2", dependsOn: ["t1"] }),
    ];
    expect(hasCycles(tasks)).toBe(true);
  });

  it("detects an indirect cycle", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["t3"] }),
      makeTask({ id: "t2", dependsOn: ["t1"] }),
      makeTask({ id: "t3", dependsOn: ["t2"] }),
    ];
    expect(hasCycles(tasks)).toBe(true);
  });

  it("ignores dangling deps (not in task set)", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["external"] }),
    ];
    expect(hasCycles(tasks)).toBe(false);
  });
});

// ── findDanglingDeps ───────────────────────────────────

describe("findDanglingDeps", () => {
  it("returns empty when all deps exist", () => {
    const tasks = [
      makeTask({ id: "t1" }),
      makeTask({ id: "t2", dependsOn: ["t1"] }),
    ];
    expect(findDanglingDeps(tasks)).toEqual([]);
  });

  it("finds dangling references", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["nonexistent"] }),
    ];
    const dangling = findDanglingDeps(tasks);
    expect(dangling).toEqual([{ taskId: "t1", missingDep: "nonexistent" }]);
  });

  it("finds multiple dangling refs across tasks", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["missing-a"] }),
      makeTask({ id: "t2", dependsOn: ["t1", "missing-b"] }),
    ];
    const dangling = findDanglingDeps(tasks);
    expect(dangling).toHaveLength(2);
  });
});

// ── validateDecomposition ──────────────────────────────

describe("validateDecomposition", () => {
  it("returns no warnings/errors for a valid plan", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/a/"] }),
      makeTask({ id: "t2", fileScope: ["src/b/"] }),
      makeTask({ id: "t3", fileScope: ["src/c/"], dependsOn: ["t1"] }),
    ];
    const { warnings, errors } = validateDecomposition(tasks);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it("warns on single task", () => {
    const tasks = [makeTask({ id: "t1", fileScope: ["src/"] })];
    const { warnings } = validateDecomposition(tasks);
    expect(warnings.some((w) => w.includes("1 task"))).toBe(true);
  });

  it("warns on >12 tasks", () => {
    const tasks = Array.from({ length: 13 }, (_, i) =>
      makeTask({ id: `t${i}`, fileScope: [`src/area${i}/`] }),
    );
    const { warnings } = validateDecomposition(tasks);
    expect(warnings.some((w) => w.includes("13 tasks"))).toBe(true);
  });

  it("warns on overlapping scopes", () => {
    const tasks = [
      makeTask({ id: "t1", fileScope: ["src/"] }),
      makeTask({ id: "t2", fileScope: ["src/services/"] }),
    ];
    const { warnings } = validateDecomposition(tasks);
    expect(warnings.some((w) => w.includes("overlap"))).toBe(true);
  });

  it("errors on cycles", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["t2"], fileScope: ["src/a/"] }),
      makeTask({ id: "t2", dependsOn: ["t1"], fileScope: ["src/b/"] }),
    ];
    const { errors } = validateDecomposition(tasks);
    expect(errors.some((e) => e.includes("cycles"))).toBe(true);
  });

  it("errors on dangling deps", () => {
    const tasks = [
      makeTask({ id: "t1", dependsOn: ["missing"], fileScope: ["src/"] }),
      makeTask({ id: "t2", fileScope: ["lib/"] }),
    ];
    const { errors } = validateDecomposition(tasks);
    expect(errors.some((e) => e.includes("missing"))).toBe(true);
  });
});

// ── extractJson ────────────────────────────────────────

describe("extractJson", () => {
  it("parses raw JSON", () => {
    const result = extractJson('{"tasks":[]}');
    expect(result).toEqual({ tasks: [] });
  });

  it("extracts from markdown code block", () => {
    const text = 'Some text\n```json\n{"tasks":[{"id":"t1"}]}\n```\nMore text';
    const result = extractJson(text) as { tasks: Array<{ id: string }> };
    expect(result.tasks[0]!.id).toBe("t1");
  });

  it("extracts from untagged code block", () => {
    const text = '```\n{"key":"value"}\n```';
    const result = extractJson(text) as { key: string };
    expect(result.key).toBe("value");
  });

  it("extracts object from surrounding text", () => {
    const text = 'Here is the plan: {"tasks":[]} and that is it.';
    const result = extractJson(text);
    expect(result).toEqual({ tasks: [] });
  });

  it("throws on no JSON found", () => {
    expect(() => extractJson("no json here at all")).toThrow("Could not extract JSON");
  });
});

// ── approve ────────────────────────────────────────────

describe("approve", () => {
  function createMockStores() {
    let taskCounter = 0;
    const createdTasks: Record<string, unknown>[] = [];
    const createdDeps: [string, string][] = [];
    let createdGroup: { projectId: string; title: string; description?: string; proposalId?: string } | null = null;
    let createdDecision: { projectId: string; title: string; rationale?: string; context?: string } | null = null;
    let decisionCallbackCalled = false;

    const projectStore: DecomposerProjectStore = {
      async getProject() { return null; },
    };

    const taskStore: DecomposerTaskStore = {
      async createTask(data: Record<string, unknown>) {
        taskCounter++;
        createdTasks.push(data);
        return { id: `db-${taskCounter}`, title: data["title"] as string };
      },
      async addDependency(taskId: string, dependsOnTaskId: string) {
        createdDeps.push([taskId, dependsOnTaskId]);
      },
    };

    const taskGroupStore: DecomposerTaskGroupStore = {
      async create(data) {
        createdGroup = data;
        return { id: "group-1" };
      },
    };

    const decisionStore: DecomposerDecisionStore = {
      async createDecision(data) {
        createdDecision = data;
        return {
          id: "decision-1",
          projectId: data.projectId,
          title: data.title,
          rationale: data.rationale ?? null,
          context: data.context ?? null,
          createdAt: new Date().toISOString(),
        };
      },
    };

    return {
      projectStore,
      taskStore,
      taskGroupStore,
      decisionStore,
      createdTasks,
      createdDeps,
      get createdGroup() { return createdGroup; },
      get createdDecision() { return createdDecision; },
      get decisionCallbackCalled() { return decisionCallbackCalled; },
      onDecisionCreated: () => { decisionCallbackCalled = true; },
    };
  }

  function makePlan(overrides?: Partial<DecompositionPlan>): DecompositionPlan {
    return {
      projectId: "proj-1",
      intent: "Add authentication",
      strategy: "auto",
      tasks: [
        {
          id: "t1",
          title: "Create auth service",
          description: "Implement auth service",
          priority: "high",
          acceptanceCriteria: "Auth service works",
          fileScope: ["src/services/auth/"],
          dependsOn: [],
          parallelGroup: 1,
        },
        {
          id: "t2",
          title: "Add auth routes",
          description: "Add login/logout routes",
          priority: "medium",
          acceptanceCriteria: "Routes respond correctly",
          fileScope: ["src/routes/auth.ts"],
          dependsOn: ["t1"],
          parallelGroup: 2,
        },
      ],
      rationale: "Split by service vs routes",
      estimatedComplexity: "moderate",
      warnings: [],
      ...overrides,
    };
  }

  it("creates task group with correct data", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    const plan = makePlan();
    await decomposer.approve(plan);

    expect(mocks.createdGroup).toEqual({
      projectId: "proj-1",
      title: "Add authentication",
      description: "Split by service vs routes",
    });
  });

  it("creates tasks with file scope in description", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    await decomposer.approve(makePlan());

    expect(mocks.createdTasks).toHaveLength(2);

    const task1 = mocks.createdTasks[0]!;
    expect(task1["title"]).toBe("Create auth service");
    expect(task1["projectId"]).toBe("proj-1");
    expect(task1["groupId"]).toBe("group-1");
    expect(task1["workflowType"]).toBe("light");
    expect(task1["status"]).toBe("open");
    expect((task1["description"] as string)).toContain("## File Scope");
    expect((task1["description"] as string)).toContain("src/services/auth/");
    expect((task1["acceptanceCriteria"] as string)).toContain("within the declared file scope");
  });

  it("wires dependencies correctly", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    const result = await decomposer.approve(makePlan());

    // t2 depends on t1 → db-2 depends on db-1
    expect(mocks.createdDeps).toEqual([["db-2", "db-1"]]);
    expect(result.dependenciesCreated).toBe(1);
  });

  it("logs decision with rationale and context", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    const result = await decomposer.approve(makePlan());

    expect(mocks.createdDecision).not.toBeNull();
    expect(mocks.createdDecision!.title).toBe("Decomposition: Add authentication");
    expect(mocks.createdDecision!.rationale).toBe("Split by service vs routes");

    const context = JSON.parse(mocks.createdDecision!.context!) as Record<string, unknown>;
    expect(context["groupId"]).toBe("group-1");
    expect(context["taskCount"]).toBe(2);

    expect(result.decisionId).toBe("decision-1");
  });

  it("calls onDecisionCreated callback", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
      onDecisionCreated: mocks.onDecisionCreated,
    });

    await decomposer.approve(makePlan());
    expect(mocks.decisionCallbackCalled).toBe(true);
  });

  it("returns correct materialization result", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    const result = await decomposer.approve(makePlan());

    expect(result.groupId).toBe("group-1");
    expect(result.tasks).toHaveLength(2);
    expect(result.tasks[0]).toEqual({ id: "db-1", title: "Create auth service", localId: "t1" });
    expect(result.tasks[1]).toEqual({ id: "db-2", title: "Add auth routes", localId: "t2" });
    expect(result.dependenciesCreated).toBe(1);
    expect(result.decisionId).toBe("decision-1");
  });

  it("handles plan with no dependencies", async () => {
    const mocks = createMockStores();
    const decomposer = createTaskDecomposer({
      pluginLoader: new PluginLoader(),
      ...mocks,
    });

    const plan = makePlan({
      tasks: [
        { id: "t1", title: "Task A", description: "A", priority: "medium", acceptanceCriteria: "Done", fileScope: ["src/a/"], dependsOn: [], parallelGroup: 1 },
        { id: "t2", title: "Task B", description: "B", priority: "medium", acceptanceCriteria: "Done", fileScope: ["src/b/"], dependsOn: [], parallelGroup: 1 },
      ],
    });

    const result = await decomposer.approve(plan);
    expect(result.dependenciesCreated).toBe(0);
    expect(mocks.createdDeps).toEqual([]);
  });
});
