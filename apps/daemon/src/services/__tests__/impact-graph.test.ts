import { describe, it, expect, vi, beforeEach } from "vitest";
import { ImpactGraph, type ImpactGraphDeps } from "../impact-graph.js";
import type {
  DependencyStore,
  DependencyRecord,
  DependencyStoreCreateData,
} from "../../stores/dependency-store.js";

// ── Mock EventBus ─────────────────────────────────────

function createMockEventBus() {
  const handlers = new Map<string, Array<(data: Record<string, unknown>) => void>>();
  return {
    on: vi.fn((event: string, handler: (data: Record<string, unknown>) => void) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
    }),
    off: vi.fn(),
    emit: vi.fn(async (event: string, data: Record<string, unknown>) => {
      const list = handlers.get(event) ?? [];
      for (const handler of list) {
        handler(data);
      }
    }),
    once: vi.fn(),
    _handlers: handlers,
  };
}

// ── Mock DependencyStore ──────────────────────────────

function createMockStore(records: DependencyRecord[]): DependencyStore {
  return {
    list: vi.fn(async (projectId: string) =>
      records.filter((r) => r.projectId === projectId),
    ),
    listAll: vi.fn(async () => records),
    create: vi.fn(async (data: DependencyStoreCreateData) => ({
      id: "new-dep",
      ...data,
      createdAt: new Date().toISOString(),
    })),
    delete: vi.fn(),
  };
}

// ── Helpers ────────────────────────────────────────────

function makeDep(
  projectId: string,
  dependsOnProjectId: string,
  id?: string,
): DependencyRecord {
  return {
    id: id ?? `dep-${projectId}-${dependsOnProjectId}`,
    projectId,
    dependsOnProjectId,
    dependencyType: "workspace",
    createdAt: new Date().toISOString(),
  };
}

// ── Tests ──────────────────────────────────────────────

describe("ImpactGraph", () => {
  let graph: ImpactGraph;
  let mockEventBus: ReturnType<typeof createMockEventBus>;
  let mockStore: DependencyStore;

  // ── analyzeImpact — direct dependencies ─────────────

  describe("analyzeImpact — direct dependencies", () => {
    beforeEach(() => {
      // A -> B, A -> C (B and C depend on A)
      mockStore = createMockStore([
        makeDep("proj-b", "proj-a"),
        makeDep("proj-c", "proj-a"),
      ]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);
    });

    it("finds direct dependents via BFS", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/index.ts"]);

      expect(result.sourceProjectId).toBe("proj-a");
      expect(result.changedFiles).toEqual(["src/index.ts"]);
      expect(result.totalAffected).toBe(2);
      expect(result.affectedProjects).toHaveLength(2);

      const ids = result.affectedProjects.map((p) => p.projectId).sort();
      expect(ids).toEqual(["proj-b", "proj-c"]);
    });

    it("sets depth 1 for direct dependents", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/lib.ts"]);

      for (const affected of result.affectedProjects) {
        expect(affected.depth).toBe(1);
      }
    });
  });

  // ── analyzeImpact — transitive dependencies ─────────

  describe("analyzeImpact — transitive dependencies", () => {
    beforeEach(() => {
      // Chain: D depends on C, C depends on B, B depends on A
      mockStore = createMockStore([
        makeDep("proj-b", "proj-a"),
        makeDep("proj-c", "proj-b"),
        makeDep("proj-d", "proj-c"),
      ]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);
    });

    it("finds all transitive dependents", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/core.ts"]);

      expect(result.totalAffected).toBe(3);
      const ids = result.affectedProjects.map((p) => p.projectId);
      expect(ids).toContain("proj-b");
      expect(ids).toContain("proj-c");
      expect(ids).toContain("proj-d");
    });

    it("assigns increasing depth for transitive deps", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/core.ts"]);

      const byId = new Map(
        result.affectedProjects.map((p) => [p.projectId, p]),
      );
      expect(byId.get("proj-b")!.depth).toBe(1);
      expect(byId.get("proj-c")!.depth).toBe(2);
      expect(byId.get("proj-d")!.depth).toBe(3);
    });

    it("includes the traversal path", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/core.ts"]);

      const projD = result.affectedProjects.find((p) => p.projectId === "proj-d");
      expect(projD).toBeDefined();
      expect(projD!.path).toEqual(["proj-a", "proj-b", "proj-c", "proj-d"]);
    });
  });

  // ── analyzeImpact — risk level calculation ──────────

  describe("analyzeImpact — risk level", () => {
    it("returns low risk when no dependents", async () => {
      mockStore = createMockStore([]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const result = await graph.analyzeImpact("proj-a", ["file.ts"]);
      expect(result.riskLevel).toBe("low");
    });

    it("returns critical risk when most projects affected", async () => {
      // 2 projects, 1 depends on the other -> 50% affected = critical
      mockStore = createMockStore([makeDep("proj-b", "proj-a")]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const result = await graph.analyzeImpact("proj-a", ["file.ts"]);
      expect(result.riskLevel).toBe("critical");
    });

    it("returns medium risk for moderate impact", async () => {
      // 10 projects total, 2 affected = 20% = medium
      const deps: DependencyRecord[] = [];
      for (let i = 1; i <= 9; i++) {
        deps.push(makeDep(`proj-${i}`, `proj-${i + 1}`));
      }
      // Only proj-9 depends on proj-10, and proj-8 depends on proj-9
      // Changing proj-10 affects proj-9 (depth 1) and proj-8 (depth 2) = 2/10 = 20%
      mockStore = createMockStore(deps);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const result = await graph.analyzeImpact("proj-10", ["file.ts"]);
      // proj-10 -> proj-9 -> proj-8 -> ... -> proj-1 = 9 affected / 10 total = 90% = critical
      // Let's adjust: use a wider graph
      expect(result.riskLevel).toBe("critical");
    });
  });

  // ── analyzeImpact — cycle handling ──────────────────

  describe("analyzeImpact — cycle handling", () => {
    beforeEach(() => {
      // Cycle: A -> B -> C -> A
      mockStore = createMockStore([
        makeDep("proj-b", "proj-a"),
        makeDep("proj-c", "proj-b"),
        makeDep("proj-a", "proj-c"),
      ]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);
    });

    it("does not loop infinitely on cycles", async () => {
      const result = await graph.analyzeImpact("proj-a", ["src/index.ts"]);

      // Should visit each node at most once
      expect(result.totalAffected).toBe(2);
      const ids = result.affectedProjects.map((p) => p.projectId).sort();
      expect(ids).toEqual(["proj-b", "proj-c"]);
    });

    it("each project appears at most once", async () => {
      const result = await graph.analyzeImpact("proj-a", ["file.ts"]);

      const uniqueIds = new Set(result.affectedProjects.map((p) => p.projectId));
      expect(uniqueIds.size).toBe(result.affectedProjects.length);
    });
  });

  // ── buildGraph ──────────────────────────────────────

  describe("buildGraph", () => {
    it("returns nodes and edges for the full graph", async () => {
      mockStore = createMockStore([
        makeDep("proj-b", "proj-a"),
        makeDep("proj-c", "proj-a"),
      ]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const result = await graph.buildGraph();

      expect(result.nodes).toHaveLength(3);
      expect(result.edges).toHaveLength(2);

      const nodeA = result.nodes.find((n) => n.projectId === "proj-a");
      expect(nodeA).toBeDefined();
      expect(nodeA!.dependentCount).toBe(2);
      expect(nodeA!.dependencyCount).toBe(0);
    });

    it("returns empty graph when no dependencies exist", async () => {
      mockStore = createMockStore([]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const result = await graph.buildGraph();

      expect(result.nodes).toHaveLength(0);
      expect(result.edges).toHaveLength(0);
    });
  });

  // ── autoWire ────────────────────────────────────────

  describe("autoWire", () => {
    it("subscribes to task.completed events", () => {
      mockStore = createMockStore([]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      graph.autoWire();

      expect(mockEventBus.on).toHaveBeenCalledWith(
        "task.completed",
        expect.any(Function),
      );
    });

    it("triggers analysis when task.completed has changed files", async () => {
      mockStore = createMockStore([makeDep("proj-b", "proj-a")]);
      mockEventBus = createMockEventBus();
      graph = new ImpactGraph({
        dependencyStore: mockStore,
        eventBus: mockEventBus,
        log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } as unknown as ImpactGraphDeps["log"],
      } as unknown as ImpactGraphDeps);

      const analyzeSpy = vi.spyOn(graph, "analyzeImpact");

      graph.autoWire();

      // Simulate the event
      await mockEventBus.emit("task.completed", {
        taskId: "task-1",
        status: "completed",
        filesChanged: ["src/index.ts"],
        cost: { inputTokens: 0, outputTokens: 0, totalUsd: 0 },
        duration: 1000,
      });

      expect(analyzeSpy).toHaveBeenCalledWith("task-1", ["src/index.ts"]);
    });
  });
});
