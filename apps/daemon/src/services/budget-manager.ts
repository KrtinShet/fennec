/**
 * BudgetManager — budget enforcement and pressure-based model routing.
 *
 * Tracks per-project spending against configurable budget ceilings.
 * As spending approaches the ceiling, the "pressure" value increases,
 * triggering model tier downgrades (heavy -> standard -> light) to
 * conserve budget.
 *
 * Enforcement modes:
 * - "warn": allow execution but emit warnings when ceiling reached
 * - "pause": halt new executions until budget is increased or reset
 * - "halt": hard stop, no new executions permitted
 */

import { EventEmitter } from "node:events";
import pino from "pino";
import type { Logger } from "../logger.js";

// ── Types ──────────────────────────────────────────────

export interface BudgetConfig {
  projectId: string;
  ceilingDollars: number;
  enforcement: "warn" | "pause" | "halt";
  alertThresholds: number[];      // e.g., [0.5, 0.75, 0.9]
}

export interface BudgetStatus {
  projectId: string;
  totalSpent: number;
  ceiling: number;
  remainingBudget: number;
  pressure: number;               // 0-1, how close to ceiling
  enforcement: string;
  modelTierOverride?: "light" | "standard";
}

export interface CostEntry {
  taskId: string;
  sessionId: string;
  projectId: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  cost: number;
  timestamp: Date;
}

export interface BudgetManagerDeps {
  log?: Logger;
}

// ── Model costs (per million tokens) ───────────────────

const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "claude-opus-4-6": { input: 15, output: 75 },
  "claude-sonnet-4-6": { input: 3, output: 15 },
  "claude-haiku-4-5": { input: 0.80, output: 4 },
};

// ── Pressure thresholds for model downgrade ─────────────

const PRESSURE_DOWNGRADE_TO_STANDARD = 0.7;
const PRESSURE_DOWNGRADE_TO_LIGHT = 0.9;

// ── BudgetManager ──────────────────────────────────────

export class BudgetManager extends EventEmitter {
  private budgets = new Map<string, BudgetConfig>();
  private projectCosts = new Map<string, CostEntry[]>();
  private alertedThresholds = new Map<string, Set<number>>();
  private log: Logger;

  constructor(deps?: BudgetManagerDeps) {
    super();
    this.log = deps?.log ?? pino({ name: "budget-manager", level: "info" });
  }

  /**
   * Set or update the budget configuration for a project.
   */
  setBudget(config: BudgetConfig): void {
    this.budgets.set(config.projectId, config);
    this.alertedThresholds.set(config.projectId, new Set());

    this.log.info(
      { projectId: config.projectId, ceiling: config.ceilingDollars, enforcement: config.enforcement },
      "Budget configured",
    );
  }

  /**
   * Get budget configuration for a project.
   */
  getBudget(projectId: string): BudgetConfig | undefined {
    return this.budgets.get(projectId);
  }

  /**
   * Record a cost event and check for threshold alerts.
   */
  recordCost(entry: CostEntry): void {
    const existing = this.projectCosts.get(entry.projectId) ?? [];
    existing.push(entry);
    this.projectCosts.set(entry.projectId, existing);

    this.log.debug(
      { projectId: entry.projectId, taskId: entry.taskId, cost: entry.cost, model: entry.model },
      "Cost recorded",
    );

    // Check for threshold alerts
    this.checkAlerts(entry.projectId);
  }

  /**
   * Get the current budget status for a project.
   */
  getStatus(projectId: string): BudgetStatus {
    const config = this.budgets.get(projectId);

    const totalSpent = this.getTotalSpent(projectId);

    if (!config) {
      return {
        projectId,
        totalSpent,
        ceiling: Infinity,
        remainingBudget: Infinity,
        pressure: 0,
        enforcement: "none",
      };
    }

    const pressure = config.ceilingDollars > 0
      ? Math.min(1, totalSpent / config.ceilingDollars)
      : 0;

    // Determine model tier override based on pressure
    let modelTierOverride: "light" | "standard" | undefined;
    if (pressure > PRESSURE_DOWNGRADE_TO_LIGHT) {
      modelTierOverride = "light";
    } else if (pressure > PRESSURE_DOWNGRADE_TO_STANDARD) {
      modelTierOverride = "standard";
    }

    return {
      projectId,
      totalSpent: roundCost(totalSpent),
      ceiling: config.ceilingDollars,
      remainingBudget: roundCost(Math.max(0, config.ceilingDollars - totalSpent)),
      pressure: Math.round(pressure * 1000) / 1000, // 3 decimal precision
      enforcement: config.enforcement,
      modelTierOverride,
    };
  }

  /**
   * Check if execution should proceed based on budget constraints.
   */
  shouldProceed(projectId: string): { proceed: boolean; reason?: string } {
    const status = this.getStatus(projectId);

    if (status.pressure >= 1.0) {
      switch (status.enforcement) {
        case "halt":
          return {
            proceed: false,
            reason: `Budget ceiling reached: $${status.totalSpent.toFixed(2)}/$${status.ceiling.toFixed(2)}`,
          };
        case "pause":
          return {
            proceed: false,
            reason: "Budget ceiling reached, pausing for approval",
          };
        case "warn":
          return {
            proceed: true,
            reason: "WARNING: Budget ceiling exceeded",
          };
        default:
          return { proceed: true };
      }
    }

    return { proceed: true };
  }

  /**
   * Calculate the cost for a given model and token usage.
   */
  calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const costs = MODEL_COSTS[model];
    if (!costs) return 0;

    return roundCost(
      (promptTokens / 1_000_000) * costs.input +
      (completionTokens / 1_000_000) * costs.output,
    );
  }

  /**
   * Get all cost entries for a project.
   */
  getProjectCosts(projectId: string): CostEntry[] {
    return this.projectCosts.get(projectId) ?? [];
  }

  /**
   * Get total amount spent for a project.
   */
  getTotalSpent(projectId: string): number {
    const costs = this.projectCosts.get(projectId) ?? [];
    let total = 0;
    for (const c of costs) {
      total += c.cost;
    }
    return total;
  }

  /**
   * Reset cost tracking for a project (e.g., at the start of a new billing cycle).
   */
  resetCosts(projectId: string): void {
    this.projectCosts.delete(projectId);
    this.alertedThresholds.set(projectId, new Set());
    this.log.info({ projectId }, "Project costs reset");
  }

  /**
   * Remove all budget tracking for a project.
   */
  removeBudget(projectId: string): void {
    this.budgets.delete(projectId);
    this.projectCosts.delete(projectId);
    this.alertedThresholds.delete(projectId);
    this.log.info({ projectId }, "Budget removed");
  }

  /**
   * Get a summary of all tracked projects and their budget status.
   */
  getAllStatuses(): BudgetStatus[] {
    const projectIds = new Set<string>();
    for (const id of this.budgets.keys()) {
      projectIds.add(id);
    }
    for (const id of this.projectCosts.keys()) {
      projectIds.add(id);
    }

    const statuses: BudgetStatus[] = [];
    for (const id of projectIds) {
      statuses.push(this.getStatus(id));
    }
    return statuses;
  }

  /**
   * Clean up all tracking data.
   */
  dispose(): void {
    this.budgets.clear();
    this.projectCosts.clear();
    this.alertedThresholds.clear();
    this.removeAllListeners();
  }

  // ── Internal ─────────────────────────────────────────

  private checkAlerts(projectId: string): void {
    const config = this.budgets.get(projectId);
    if (!config) return;

    const status = this.getStatus(projectId);
    const alerted = this.alertedThresholds.get(projectId) ?? new Set();

    for (const threshold of config.alertThresholds) {
      if (status.pressure >= threshold && !alerted.has(threshold)) {
        alerted.add(threshold);
        this.alertedThresholds.set(projectId, alerted);

        const percentStr = `${Math.round(threshold * 100)}%`;
        this.log.warn(
          { projectId, threshold, pressure: status.pressure, totalSpent: status.totalSpent, ceiling: status.ceiling },
          `Budget alert: ${percentStr} of ceiling reached`,
        );
        this.emit("budget:alert", {
          projectId,
          threshold,
          pressure: status.pressure,
          totalSpent: status.totalSpent,
          ceiling: status.ceiling,
        });
      }
    }
  }
}

// ── Helpers ──────────────────────────────────────────

function roundCost(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}
