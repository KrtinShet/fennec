import { describe, it, expect, vi, beforeEach } from "vitest";
import { BudgetManager, type BudgetConfig, type CostEntry } from "../budget-manager.js";

// ── Helpers ────────────────────────────────────────────

function makeEntry(overrides?: Partial<CostEntry>): CostEntry {
  return {
    taskId: "task-1",
    sessionId: "session-1",
    projectId: "proj-1",
    model: "claude-sonnet-4-6",
    promptTokens: 10_000,
    completionTokens: 5_000,
    cost: 0.105,
    timestamp: new Date(),
    ...overrides,
  };
}

function makeBudget(overrides?: Partial<BudgetConfig>): BudgetConfig {
  return {
    projectId: "proj-1",
    ceilingDollars: 10.0,
    enforcement: "halt",
    alertThresholds: [0.5, 0.75, 0.9],
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────

describe("BudgetManager", () => {
  let manager: BudgetManager;

  beforeEach(() => {
    manager = new BudgetManager();
  });

  // ── setBudget / getBudget ──────────────────────────

  describe("setBudget / getBudget", () => {
    it("stores and retrieves budget config", () => {
      manager.setBudget(makeBudget());

      const config = manager.getBudget("proj-1");
      expect(config).toBeDefined();
      expect(config!.ceilingDollars).toBe(10.0);
      expect(config!.enforcement).toBe("halt");
    });

    it("returns undefined for unknown project", () => {
      expect(manager.getBudget("nonexistent")).toBeUndefined();
    });
  });

  // ── recordCost ─────────────────────────────────────

  describe("recordCost", () => {
    it("accumulates costs for a project", () => {
      manager.recordCost(makeEntry({ cost: 0.05 }));
      manager.recordCost(makeEntry({ cost: 0.03 }));

      const costs = manager.getProjectCosts("proj-1");
      expect(costs).toHaveLength(2);

      const total = manager.getTotalSpent("proj-1");
      expect(total).toBeCloseTo(0.08, 4);
    });

    it("returns zero for project with no costs", () => {
      expect(manager.getTotalSpent("proj-1")).toBe(0);
    });
  });

  // ── getStatus ──────────────────────────────────────

  describe("getStatus", () => {
    it("returns infinite budget when no config set", () => {
      const status = manager.getStatus("proj-1");

      expect(status.ceiling).toBe(Infinity);
      expect(status.remainingBudget).toBe(Infinity);
      expect(status.pressure).toBe(0);
      expect(status.enforcement).toBe("none");
      expect(status.modelTierOverride).toBeUndefined();
    });

    it("calculates pressure correctly", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0 }));
      manager.recordCost(makeEntry({ cost: 5.0 }));

      const status = manager.getStatus("proj-1");

      expect(status.pressure).toBe(0.5);
      expect(status.totalSpent).toBeCloseTo(5.0, 4);
      expect(status.remainingBudget).toBeCloseTo(5.0, 4);
    });

    it("does not apply model override below 70% pressure", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0 }));
      manager.recordCost(makeEntry({ cost: 5.0 })); // 50%

      const status = manager.getStatus("proj-1");
      expect(status.modelTierOverride).toBeUndefined();
    });

    it("downgrades to standard at >70% pressure", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0 }));
      manager.recordCost(makeEntry({ cost: 7.5 })); // 75%

      const status = manager.getStatus("proj-1");
      expect(status.modelTierOverride).toBe("standard");
    });

    it("downgrades to light at >90% pressure", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0 }));
      manager.recordCost(makeEntry({ cost: 9.5 })); // 95%

      const status = manager.getStatus("proj-1");
      expect(status.modelTierOverride).toBe("light");
    });

    it("caps pressure at 1.0", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0 }));
      manager.recordCost(makeEntry({ cost: 15.0 })); // 150%

      const status = manager.getStatus("proj-1");
      expect(status.pressure).toBe(1);
      expect(status.remainingBudget).toBe(0);
    });
  });

  // ── shouldProceed ──────────────────────────────────

  describe("shouldProceed", () => {
    it("allows execution when under budget", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0, enforcement: "halt" }));
      manager.recordCost(makeEntry({ cost: 5.0 }));

      const result = manager.shouldProceed("proj-1");

      expect(result.proceed).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it("halts execution when ceiling reached with halt enforcement", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0, enforcement: "halt" }));
      manager.recordCost(makeEntry({ cost: 10.0 }));

      const result = manager.shouldProceed("proj-1");

      expect(result.proceed).toBe(false);
      expect(result.reason).toContain("Budget ceiling reached");
    });

    it("pauses execution when ceiling reached with pause enforcement", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0, enforcement: "pause" }));
      manager.recordCost(makeEntry({ cost: 10.0 }));

      const result = manager.shouldProceed("proj-1");

      expect(result.proceed).toBe(false);
      expect(result.reason).toContain("pausing for approval");
    });

    it("warns but allows execution when ceiling reached with warn enforcement", () => {
      manager.setBudget(makeBudget({ ceilingDollars: 10.0, enforcement: "warn" }));
      manager.recordCost(makeEntry({ cost: 10.0 }));

      const result = manager.shouldProceed("proj-1");

      expect(result.proceed).toBe(true);
      expect(result.reason).toContain("WARNING");
    });

    it("allows execution when no budget configured", () => {
      const result = manager.shouldProceed("proj-1");

      expect(result.proceed).toBe(true);
    });
  });

  // ── calculateCost ──────────────────────────────────

  describe("calculateCost", () => {
    it("calculates cost for claude-sonnet-4-6", () => {
      const cost = manager.calculateCost("claude-sonnet-4-6", 1_000_000, 1_000_000);

      // input: $3/M, output: $15/M
      expect(cost).toBeCloseTo(18.0, 2);
    });

    it("calculates cost for claude-opus-4-6", () => {
      const cost = manager.calculateCost("claude-opus-4-6", 1_000_000, 1_000_000);

      // input: $15/M, output: $75/M
      expect(cost).toBeCloseTo(90.0, 2);
    });

    it("calculates cost for claude-haiku-4-5", () => {
      const cost = manager.calculateCost("claude-haiku-4-5", 1_000_000, 1_000_000);

      // input: $0.80/M, output: $4/M
      expect(cost).toBeCloseTo(4.80, 2);
    });

    it("returns 0 for unknown model", () => {
      const cost = manager.calculateCost("unknown-model", 1_000_000, 1_000_000);
      expect(cost).toBe(0);
    });

    it("handles small token counts", () => {
      const cost = manager.calculateCost("claude-sonnet-4-6", 1000, 500);

      // input: 1000/1M * $3 = $0.003, output: 500/1M * $15 = $0.0075
      expect(cost).toBeCloseTo(0.0105, 4);
    });
  });

  // ── Alert thresholds ──────────────────────────────

  describe("alert thresholds", () => {
    it("emits budget:alert when threshold is crossed", () => {
      const handler = vi.fn();
      manager.on("budget:alert", handler);

      manager.setBudget(makeBudget({ ceilingDollars: 10.0, alertThresholds: [0.5, 0.9] }));

      // Record cost that crosses 50%
      manager.recordCost(makeEntry({ cost: 5.5 }));

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: "proj-1",
          threshold: 0.5,
        }),
      );
    });

    it("does not re-emit for an already crossed threshold", () => {
      const handler = vi.fn();
      manager.on("budget:alert", handler);

      manager.setBudget(makeBudget({ ceilingDollars: 10.0, alertThresholds: [0.5] }));

      manager.recordCost(makeEntry({ cost: 6.0 })); // crosses 50%
      manager.recordCost(makeEntry({ cost: 1.0 })); // still above 50%

      expect(handler).toHaveBeenCalledOnce();
    });

    it("emits multiple alerts for multiple thresholds", () => {
      const handler = vi.fn();
      manager.on("budget:alert", handler);

      manager.setBudget(makeBudget({ ceilingDollars: 10.0, alertThresholds: [0.5, 0.75, 0.9] }));

      // Cross all thresholds at once
      manager.recordCost(makeEntry({ cost: 9.5 }));

      expect(handler).toHaveBeenCalledTimes(3);
    });
  });

  // ── resetCosts ────────────────────────────────────

  describe("resetCosts", () => {
    it("clears all cost entries for a project", () => {
      manager.recordCost(makeEntry({ cost: 5.0 }));

      manager.resetCosts("proj-1");

      expect(manager.getTotalSpent("proj-1")).toBe(0);
      expect(manager.getProjectCosts("proj-1")).toEqual([]);
    });

    it("resets alert threshold tracking", () => {
      const handler = vi.fn();
      manager.on("budget:alert", handler);

      manager.setBudget(makeBudget({ ceilingDollars: 10.0, alertThresholds: [0.5] }));
      manager.recordCost(makeEntry({ cost: 6.0 })); // crosses 50%

      manager.resetCosts("proj-1");

      // Crossing again should trigger alert again
      manager.recordCost(makeEntry({ cost: 6.0 }));

      expect(handler).toHaveBeenCalledTimes(2);
    });
  });

  // ── removeBudget ──────────────────────────────────

  describe("removeBudget", () => {
    it("removes all tracking for a project", () => {
      manager.setBudget(makeBudget());
      manager.recordCost(makeEntry({ cost: 5.0 }));

      manager.removeBudget("proj-1");

      expect(manager.getBudget("proj-1")).toBeUndefined();
      expect(manager.getTotalSpent("proj-1")).toBe(0);
    });
  });

  // ── getAllStatuses ─────────────────────────────────

  describe("getAllStatuses", () => {
    it("returns status for all tracked projects", () => {
      manager.setBudget(makeBudget({ projectId: "proj-1" }));
      manager.setBudget(makeBudget({ projectId: "proj-2" }));
      manager.recordCost(makeEntry({ projectId: "proj-3", cost: 1.0 })); // no budget, but has costs

      const statuses = manager.getAllStatuses();

      expect(statuses).toHaveLength(3);
      const projectIds = statuses.map((s) => s.projectId);
      expect(projectIds).toContain("proj-1");
      expect(projectIds).toContain("proj-2");
      expect(projectIds).toContain("proj-3");
    });
  });

  // ── dispose ────────────────────────────────────────

  describe("dispose", () => {
    it("clears all state", () => {
      manager.setBudget(makeBudget());
      manager.recordCost(makeEntry({ cost: 1.0 }));

      manager.dispose();

      expect(manager.getBudget("proj-1")).toBeUndefined();
      expect(manager.getTotalSpent("proj-1")).toBe(0);
      expect(manager.getAllStatuses()).toEqual([]);
    });
  });
});
