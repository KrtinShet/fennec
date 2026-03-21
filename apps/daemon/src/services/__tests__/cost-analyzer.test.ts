import { describe, it, expect, vi } from "vitest";
import {
  createCostAnalyzer,
  type CostAnalyzerDeps,
} from "../cost-analyzer.js";
import type { ReplayStore, ReplayRecord } from "../../stores/replay-store.js";

// ── Mock helpers ─────────────────────────────────────────

function makeReplayStore(records: ReplayRecord[]): ReplayStore {
  return {
    create: vi.fn(),
    get: vi.fn(async (sessionId: string) =>
      records.find((r) => r.sessionId === sessionId) ?? null,
    ),
    update: vi.fn(),
    list: vi.fn(async (filter?: { projectId?: string; agentType?: string }) => {
      let result = records;
      if (filter?.projectId) {
        result = result.filter((r) => r.projectId === filter.projectId);
      }
      if (filter?.agentType) {
        result = result.filter((r) => r.agentType === filter.agentType);
      }
      return result;
    }),
    getByTask: vi.fn(async () => []),
  };
}

function makeProjectStore(
  projects: Array<{ id: string; name: string }> = [],
) {
  return {
    list: vi.fn().mockResolvedValue(projects),
  };
}

function makeReplay(overrides: Partial<ReplayRecord> & { sessionId: string }): ReplayRecord {
  return {
    id: overrides.sessionId,
    taskId: null,
    projectId: null,
    agentType: "claude-code",
    outcome: "success",
    toolCalls: [],
    costs: [],
    totalCost: 0,
    contextSnapshot: {},
    learnings: [],
    startedAt: "2026-03-15T10:00:00.000Z",
    finishedAt: "2026-03-15T10:05:00.000Z",
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────

describe("CostAnalyzer", () => {
  describe("getBreakdown", () => {
    it("returns empty breakdown when no records exist", async () => {
      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore([]),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      expect(breakdown.total).toBe(0);
      expect(breakdown.byProject).toEqual([]);
      expect(breakdown.byAgent).toEqual([]);
      expect(breakdown.byDay).toEqual([]);
      expect(breakdown.trend).toBe("stable");
    });

    it("aggregates costs by project", async () => {
      const records = [
        makeReplay({ sessionId: "s1", projectId: "p1", totalCost: 0.05 }),
        makeReplay({ sessionId: "s2", projectId: "p1", totalCost: 0.03 }),
        makeReplay({ sessionId: "s3", projectId: "p2", totalCost: 0.10 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore([
          { id: "p1", name: "Alpha" },
          { id: "p2", name: "Beta" },
        ]),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      expect(breakdown.total).toBeCloseTo(0.18, 5);

      const p1 = breakdown.byProject.find((p) => p.projectId === "p1");
      const p2 = breakdown.byProject.find((p) => p.projectId === "p2");

      expect(p1).toBeDefined();
      expect(p1!.cost).toBeCloseTo(0.08, 5);
      expect(p1!.sessions).toBe(2);
      expect(p1!.projectName).toBe("Alpha");

      expect(p2).toBeDefined();
      expect(p2!.cost).toBeCloseTo(0.10, 5);
      expect(p2!.sessions).toBe(1);
    });

    it("aggregates costs by agent type", async () => {
      const records = [
        makeReplay({ sessionId: "s1", agentType: "claude-code", totalCost: 0.05 }),
        makeReplay({ sessionId: "s2", agentType: "claude-code", totalCost: 0.03 }),
        makeReplay({ sessionId: "s3", agentType: "codex", totalCost: 0.02 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      const claude = breakdown.byAgent.find((a) => a.agentType === "claude-code");
      const codex = breakdown.byAgent.find((a) => a.agentType === "codex");

      expect(claude).toBeDefined();
      expect(claude!.sessions).toBe(2);
      expect(claude!.avgCostPerSession).toBeCloseTo(0.04, 5);

      expect(codex).toBeDefined();
      expect(codex!.sessions).toBe(1);
    });

    it("aggregates costs by day", async () => {
      const records = [
        makeReplay({ sessionId: "s1", startedAt: "2026-03-15T10:00:00.000Z", totalCost: 0.05 }),
        makeReplay({ sessionId: "s2", startedAt: "2026-03-15T14:00:00.000Z", totalCost: 0.03 }),
        makeReplay({ sessionId: "s3", startedAt: "2026-03-16T10:00:00.000Z", totalCost: 0.10 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      expect(breakdown.byDay.length).toBe(2);
      expect(breakdown.byDay[0]!.date).toBe("2026-03-15");
      expect(breakdown.byDay[0]!.sessions).toBe(2);
      expect(breakdown.byDay[1]!.date).toBe("2026-03-16");
    });

    it("filters by date with since option", async () => {
      const records = [
        makeReplay({ sessionId: "s1", startedAt: "2026-03-10T10:00:00.000Z", totalCost: 0.05 }),
        makeReplay({ sessionId: "s2", startedAt: "2026-03-20T10:00:00.000Z", totalCost: 0.10 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown({
        since: new Date("2026-03-15T00:00:00.000Z"),
      });

      // Only the March 20 record should be included
      expect(breakdown.total).toBeCloseTo(0.10, 5);
      expect(breakdown.byDay.length).toBe(1);
    });

    it("detects increasing trend", async () => {
      const records = [
        // Older days: low cost
        makeReplay({ sessionId: "s1", startedAt: "2026-03-10T10:00:00.000Z", totalCost: 0.01 }),
        makeReplay({ sessionId: "s2", startedAt: "2026-03-11T10:00:00.000Z", totalCost: 0.01 }),
        makeReplay({ sessionId: "s3", startedAt: "2026-03-12T10:00:00.000Z", totalCost: 0.01 }),
        // Recent days: high cost
        makeReplay({ sessionId: "s4", startedAt: "2026-03-18T10:00:00.000Z", totalCost: 0.10 }),
        makeReplay({ sessionId: "s5", startedAt: "2026-03-19T10:00:00.000Z", totalCost: 0.10 }),
        makeReplay({ sessionId: "s6", startedAt: "2026-03-20T10:00:00.000Z", totalCost: 0.10 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      expect(breakdown.trend).toBe("increasing");
    });

    it("detects decreasing trend", async () => {
      const records = [
        // Older days: high cost
        makeReplay({ sessionId: "s1", startedAt: "2026-03-10T10:00:00.000Z", totalCost: 0.10 }),
        makeReplay({ sessionId: "s2", startedAt: "2026-03-11T10:00:00.000Z", totalCost: 0.10 }),
        makeReplay({ sessionId: "s3", startedAt: "2026-03-12T10:00:00.000Z", totalCost: 0.10 }),
        // Recent days: low cost
        makeReplay({ sessionId: "s4", startedAt: "2026-03-18T10:00:00.000Z", totalCost: 0.01 }),
        makeReplay({ sessionId: "s5", startedAt: "2026-03-19T10:00:00.000Z", totalCost: 0.01 }),
        makeReplay({ sessionId: "s6", startedAt: "2026-03-20T10:00:00.000Z", totalCost: 0.01 }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const breakdown = await analyzer.getBreakdown();

      expect(breakdown.trend).toBe("decreasing");
    });
  });

  describe("getSuggestions", () => {
    it("returns empty array when no data", async () => {
      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore([]),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const suggestions = await analyzer.getSuggestions();

      expect(suggestions).toEqual([]);
    });

    it("suggests batching for many small sessions", async () => {
      const records = Array.from({ length: 15 }, (_, i) =>
        makeReplay({
          sessionId: `s${i}`,
          agentType: "researcher",
          totalCost: 0.005,
        }),
      );

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const suggestions = await analyzer.getSuggestions();

      const batchSuggestion = suggestions.find((s) => s.type === "batch_tasks");
      expect(batchSuggestion).toBeDefined();
      expect(batchSuggestion!.description).toContain("small sessions");
    });

    it("suggests caching for projects with many sessions", async () => {
      const records = Array.from({ length: 8 }, (_, i) =>
        makeReplay({
          sessionId: `s${i}`,
          projectId: "p1",
          totalCost: 0.05,
        }),
      );

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore([{ id: "p1", name: "Alpha" }]),
      };

      const analyzer = createCostAnalyzer(deps);
      const suggestions = await analyzer.getSuggestions();

      const cacheSuggestion = suggestions.find((s) => s.type === "cache_results");
      expect(cacheSuggestion).toBeDefined();
      expect(cacheSuggestion!.description).toContain("Alpha");
    });

    it("sorts suggestions by estimated savings", async () => {
      // Create records that trigger multiple suggestions
      const records = [
        ...Array.from({ length: 15 }, (_, i) =>
          makeReplay({
            sessionId: `small-${i}`,
            agentType: "researcher",
            totalCost: 0.005,
            projectId: "p1",
          }),
        ),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore([{ id: "p1", name: "Alpha" }]),
      };

      const analyzer = createCostAnalyzer(deps);
      const suggestions = await analyzer.getSuggestions();

      for (let i = 1; i < suggestions.length; i++) {
        expect(suggestions[i - 1]!.estimatedSavings).toBeGreaterThanOrEqual(
          suggestions[i]!.estimatedSavings,
        );
      }
    });
  });

  describe("estimateCost", () => {
    it("returns default estimate when no historical data", async () => {
      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore([]),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("add auth");

      expect(estimate.estimatedCost).toBe(0.05);
      expect(estimate.confidence).toBe("low");
      expect(estimate.basedOn).toBe(0);
    });

    it("estimates based on historical sessions", async () => {
      const records = [
        makeReplay({ sessionId: "s1", totalCost: 0.04, outcome: "success" }),
        makeReplay({ sessionId: "s2", totalCost: 0.06, outcome: "success" }),
        makeReplay({ sessionId: "s3", totalCost: 0.05, outcome: "failure" }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something");

      expect(estimate.estimatedCost).toBe(0.05);
      expect(estimate.basedOn).toBe(3);
      expect(estimate.breakdown.minCost).toBe(0.04);
      expect(estimate.breakdown.maxCost).toBe(0.06);
    });

    it("excludes sessions with zero cost", async () => {
      const records = [
        makeReplay({ sessionId: "s1", totalCost: 0.04, outcome: "success" }),
        makeReplay({ sessionId: "s2", totalCost: 0, outcome: "success" }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something");

      expect(estimate.basedOn).toBe(1);
      expect(estimate.estimatedCost).toBe(0.04);
    });

    it("returns low confidence with few sessions", async () => {
      const records = [
        makeReplay({ sessionId: "s1", totalCost: 0.04, outcome: "success" }),
        makeReplay({ sessionId: "s2", totalCost: 0.06, outcome: "success" }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something");

      expect(estimate.confidence).toBe("low");
    });

    it("returns medium confidence with moderate sessions", async () => {
      const records = Array.from({ length: 10 }, (_, i) =>
        makeReplay({ sessionId: `s${i}`, totalCost: 0.05, outcome: "success" }),
      );

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something");

      expect(estimate.confidence).toBe("medium");
    });

    it("returns high confidence with many sessions", async () => {
      const records = Array.from({ length: 25 }, (_, i) =>
        makeReplay({ sessionId: `s${i}`, totalCost: 0.05, outcome: "success" }),
      );

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something");

      expect(estimate.confidence).toBe("high");
    });

    it("filters by projectId", async () => {
      const records = [
        makeReplay({ sessionId: "s1", projectId: "p1", totalCost: 0.04, outcome: "success" }),
        makeReplay({ sessionId: "s2", projectId: "p2", totalCost: 0.10, outcome: "success" }),
      ];

      const deps: CostAnalyzerDeps = {
        replayStore: makeReplayStore(records),
        projectStore: makeProjectStore(),
      };

      const analyzer = createCostAnalyzer(deps);
      const estimate = await analyzer.estimateCost("fix something", "p1");

      expect(estimate.basedOn).toBe(1);
      expect(estimate.estimatedCost).toBeCloseTo(0.04, 5);
    });
  });
});
