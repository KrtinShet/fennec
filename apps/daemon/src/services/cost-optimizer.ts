/**
 * CostOptimizer — per-role cost tracking, projection, and budget enforcement.
 *
 * Tracks costs by agent role (orchestrator, worker, validator, researcher),
 * projects estimated costs for decomposition plans, and enforces budget
 * limits with warnings at 80% and auto-pause at 100%.
 */

// ── Types ────────────────────────────────────────────────

export interface RoleCostBreakdown {
  role: string;
  totalTokens: number;
  totalCost: number;
  eventCount: number;
}

export interface CostProjection {
  estimatedTotalCost: number;
  estimatedTokens: number;
  breakdown: Array<{
    role: string;
    estimatedCost: number;
    estimatedTokens: number;
    runCount: number;
  }>;
  confidence: "low" | "medium" | "high";
}

export interface BudgetStatus {
  budgetLimit: number;
  currentSpend: number;
  percentUsed: number;
  warning: boolean;   // true at 80%+
  exceeded: boolean;  // true at 100%+
  remaining: number;
}

export interface CostStoreLike {
  list(filter?: { projectId?: string }): Promise<Array<{
    inputTokens: number;
    outputTokens: number;
    cost: string;
    model: string | null;
  }>>;
  summary(filter?: { projectId?: string }): Promise<{
    totalCost: string;
    totalInputTokens: number;
    totalOutputTokens: number;
    eventCount: number;
  }>;
}

export interface EventBusLike {
  emit(event: string, data: Record<string, unknown>): Promise<void>;
}

export interface CostOptimizerDeps {
  costStore: CostStoreLike;
  eventBus?: EventBusLike;
}

// ── Constants ────────────────────────────────────────────

const WARNING_THRESHOLD = 0.8;   // 80%
const EXCEEDED_THRESHOLD = 1.0;  // 100%

const LOW_CONFIDENCE_THRESHOLD = 10;
const MEDIUM_CONFIDENCE_THRESHOLD = 50;

// ── CostOptimizer ────────────────────────────────────────

export class CostOptimizer {
  constructor(private deps: CostOptimizerDeps) {}

  /**
   * Get cost breakdown grouped by agent role.
   *
   * Lists all cost events (optionally filtered by project) and aggregates
   * totals per role. Events without a role are grouped under "unknown".
   */
  async getBreakdownByRole(projectId?: string): Promise<RoleCostBreakdown[]> {
    const events = await this.deps.costStore.list(
      projectId ? { projectId } : undefined,
    );

    const roleMap = new Map<string, { totalTokens: number; totalCost: number; eventCount: number }>();

    for (const event of events) {
      // Infer role from model name: haiku/small → researcher, opus/large → worker, sonnet → orchestrator
      const model = event.model ?? "unknown";
      const role = model.includes("haiku") ? "researcher"
        : model.includes("opus") ? "worker"
        : model.includes("sonnet") ? "orchestrator"
        : "unknown";
      const existing = roleMap.get(role);

      const tokens = event.inputTokens + event.outputTokens;
      const cost = parseFloat(event.cost) || 0;

      if (existing) {
        existing.totalTokens += tokens;
        existing.totalCost += cost;
        existing.eventCount += 1;
      } else {
        roleMap.set(role, {
          totalTokens: tokens,
          totalCost: cost,
          eventCount: 1,
        });
      }
    }

    const results: RoleCostBreakdown[] = [];
    for (const [role, data] of roleMap) {
      results.push({
        role,
        totalTokens: data.totalTokens,
        totalCost: Math.round(data.totalCost * 1_000_000) / 1_000_000, // 6 decimal precision
        eventCount: data.eventCount,
      });
    }

    // Sort by total cost descending for readability
    results.sort((a, b) => b.totalCost - a.totalCost);

    return results;
  }

  /**
   * Project the estimated cost for a decomposition plan.
   *
   * Uses the Factory.ai heuristic:
   *   total_runs = #tasks + 2 * #milestones (retries + validation)
   *
   * Roles:
   *   - Workers: task count * avg worker cost
   *   - Validators: milestone count * avg validator cost
   *   - Orchestrator: 1 run * avg orchestrator cost
   *
   * Confidence is based on historical data count:
   *   <10 events = low, <50 = medium, 50+ = high
   */
  async projectCost(plan: {
    tasks: Array<{ parallelGroup: number }>;
  }): Promise<CostProjection> {
    const taskCount = plan.tasks.length;

    // Count milestones (unique parallel groups)
    const milestoneSet = new Set<number>();
    for (const task of plan.tasks) {
      milestoneSet.add(task.parallelGroup);
    }
    const milestoneCount = milestoneSet.size;

    // Get historical averages per role
    const roleBreakdown = await this.getBreakdownByRole();
    const roleAvgMap = new Map<string, { avgCost: number; avgTokens: number }>();
    let totalEventCount = 0;

    for (const entry of roleBreakdown) {
      totalEventCount += entry.eventCount;
      if (entry.eventCount > 0) {
        roleAvgMap.set(entry.role, {
          avgCost: entry.totalCost / entry.eventCount,
          avgTokens: entry.totalTokens / entry.eventCount,
        });
      }
    }

    // Fallback averages when no historical data exists
    const defaultAvg = { avgCost: 0.05, avgTokens: 5000 };

    const workerAvg = roleAvgMap.get("worker") ?? defaultAvg;
    const validatorAvg = roleAvgMap.get("validator") ?? defaultAvg;
    const orchestratorAvg = roleAvgMap.get("orchestrator") ?? defaultAvg;

    // Calculate estimated runs per role
    const workerRuns = taskCount;
    const validatorRuns = milestoneCount * 2; // 2x for retries/validation
    const orchestratorRuns = 1;

    const workerCost = workerRuns * workerAvg.avgCost;
    const validatorCost = validatorRuns * validatorAvg.avgCost;
    const orchestratorCost = orchestratorRuns * orchestratorAvg.avgCost;

    const workerTokens = workerRuns * workerAvg.avgTokens;
    const validatorTokens = validatorRuns * validatorAvg.avgTokens;
    const orchestratorTokens = orchestratorRuns * orchestratorAvg.avgTokens;

    const breakdown: CostProjection["breakdown"] = [
      {
        role: "worker",
        estimatedCost: Math.round(workerCost * 1_000_000) / 1_000_000,
        estimatedTokens: Math.round(workerTokens),
        runCount: workerRuns,
      },
      {
        role: "validator",
        estimatedCost: Math.round(validatorCost * 1_000_000) / 1_000_000,
        estimatedTokens: Math.round(validatorTokens),
        runCount: validatorRuns,
      },
      {
        role: "orchestrator",
        estimatedCost: Math.round(orchestratorCost * 1_000_000) / 1_000_000,
        estimatedTokens: Math.round(orchestratorTokens),
        runCount: orchestratorRuns,
      },
    ];

    const estimatedTotalCost = workerCost + validatorCost + orchestratorCost;
    const estimatedTokens = workerTokens + validatorTokens + orchestratorTokens;

    // Confidence based on historical data volume
    let confidence: CostProjection["confidence"];
    if (totalEventCount < LOW_CONFIDENCE_THRESHOLD) {
      confidence = "low";
    } else if (totalEventCount < MEDIUM_CONFIDENCE_THRESHOLD) {
      confidence = "medium";
    } else {
      confidence = "high";
    }

    return {
      estimatedTotalCost: Math.round(estimatedTotalCost * 1_000_000) / 1_000_000,
      estimatedTokens: Math.round(estimatedTokens),
      breakdown,
      confidence,
    };
  }

  /**
   * Check budget status against a spending limit.
   *
   * Returns warning=true at 80%+ usage, exceeded=true at 100%+.
   */
  checkBudget(budgetLimit: number, currentSpend: number): BudgetStatus {
    const percentUsed = budgetLimit > 0
      ? (currentSpend / budgetLimit) * 100
      : (currentSpend > 0 ? 100 : 0);

    const remaining = Math.max(0, budgetLimit - currentSpend);
    const warning = percentUsed >= WARNING_THRESHOLD * 100;
    const exceeded = percentUsed >= EXCEEDED_THRESHOLD * 100;

    return {
      budgetLimit,
      currentSpend,
      percentUsed: Math.round(percentUsed * 100) / 100, // 2 decimal precision
      warning,
      exceeded,
      remaining: Math.round(remaining * 1_000_000) / 1_000_000,
    };
  }

  /**
   * Get total cost and per-role breakdown for a mission.
   *
   * Currently uses project-level cost events as an approximation,
   * since mission-to-session mapping is not directly available.
   */
  async getMissionCost(
    _missionId: string,
    projectId: string,
  ): Promise<{ total: number; byRole: RoleCostBreakdown[] }> {
    const byRole = await this.getBreakdownByRole(projectId);

    let total = 0;
    for (const entry of byRole) {
      total += entry.totalCost;
    }

    return {
      total: Math.round(total * 1_000_000) / 1_000_000,
      byRole,
    };
  }

  /**
   * Calculate savings from multi-model routing vs all-Opus.
   *
   * Compares the actual cost of using role-based model selection
   * against a hypothetical scenario where all runs used Opus.
   */
  calculateSavings(
    actualCost: number,
    allOpusCost: number,
  ): { savings: number; percentage: number } {
    const savings = allOpusCost - actualCost;
    const percentage = allOpusCost > 0
      ? Math.round((savings / allOpusCost) * 10000) / 100  // 2 decimal precision
      : 0;

    return {
      savings: Math.round(savings * 1_000_000) / 1_000_000,
      percentage,
    };
  }
}
