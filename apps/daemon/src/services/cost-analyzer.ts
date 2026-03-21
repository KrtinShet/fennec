/**
 * CostAnalyzer — analyzes agent costs and provides optimization suggestions.
 *
 * Provides cost breakdowns by project, agent type, and time period.
 * Generates optimization suggestions and cost estimates for planned tasks.
 */

import type { ReplayStore } from "../stores/replay-store.js";

// ── Types ──────────────────────────────────────────────

export interface CostBreakdown {
  total: number;
  byProject: Array<{
    projectId: string;
    projectName: string;
    cost: number;
    sessions: number;
  }>;
  byAgent: Array<{
    agentType: string;
    cost: number;
    sessions: number;
    avgCostPerSession: number;
  }>;
  byDay: Array<{
    date: string;
    cost: number;
    sessions: number;
  }>;
  trend: "increasing" | "decreasing" | "stable";
}

export interface CostSuggestion {
  type:
    | "use_cheaper_model"
    | "reduce_context"
    | "batch_tasks"
    | "cache_results";
  description: string;
  estimatedSavings: number;
  confidence: number;
}

export interface CostEstimate {
  estimatedCost: number;
  confidence: "low" | "medium" | "high";
  basedOn: number; // number of historical sessions used
  breakdown: {
    minCost: number;
    maxCost: number;
    avgCost: number;
  };
}

export interface CostAnalyzerDeps {
  replayStore: ReplayStore;
  projectStore: {
    list(): Promise<Array<{ id: string; name: string }>>;
  };
}

// ── Helpers ─────────────────────────────────────────────

function formatDate(dateStr: string): string {
  return dateStr.slice(0, 10); // YYYY-MM-DD
}

function roundCost(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

// ── Factory ─────────────────────────────────────────────

export function createCostAnalyzer(deps: CostAnalyzerDeps) {
  /**
   * Get cost breakdown by project, agent type, and time period.
   */
  async function getBreakdown(options?: {
    projectId?: string;
    agentType?: string;
    since?: Date;
  }): Promise<CostBreakdown> {
    // Fetch all replay records with optional filters
    const records = await deps.replayStore.list({
      projectId: options?.projectId,
      agentType: options?.agentType,
      limit: 10_000,
    });

    // Filter by date if specified
    const filteredRecords = options?.since
      ? records.filter(
          (r) => new Date(r.startedAt).getTime() >= options.since!.getTime(),
        )
      : records;

    // Get project names
    const projects = await deps.projectStore.list();
    const projectNameMap = new Map<string, string>();
    for (const p of projects) {
      projectNameMap.set(p.id, p.name);
    }

    // Aggregate by project
    const projectMap = new Map<
      string,
      { cost: number; sessions: number }
    >();
    for (const r of filteredRecords) {
      const pid = r.projectId ?? "_unknown";
      const existing = projectMap.get(pid) ?? { cost: 0, sessions: 0 };
      existing.cost += r.totalCost;
      existing.sessions += 1;
      projectMap.set(pid, existing);
    }

    const byProject = Array.from(projectMap.entries()).map(([projectId, data]) => ({
      projectId,
      projectName: projectNameMap.get(projectId) ?? "Unknown",
      cost: roundCost(data.cost),
      sessions: data.sessions,
    }));

    // Aggregate by agent type
    const agentMap = new Map<
      string,
      { cost: number; sessions: number }
    >();
    for (const r of filteredRecords) {
      const agent = r.agentType;
      const existing = agentMap.get(agent) ?? { cost: 0, sessions: 0 };
      existing.cost += r.totalCost;
      existing.sessions += 1;
      agentMap.set(agent, existing);
    }

    const byAgent = Array.from(agentMap.entries()).map(([agentType, data]) => ({
      agentType,
      cost: roundCost(data.cost),
      sessions: data.sessions,
      avgCostPerSession:
        data.sessions > 0 ? roundCost(data.cost / data.sessions) : 0,
    }));

    // Aggregate by day
    const dayMap = new Map<
      string,
      { cost: number; sessions: number }
    >();
    for (const r of filteredRecords) {
      const day = formatDate(r.startedAt);
      const existing = dayMap.get(day) ?? { cost: 0, sessions: 0 };
      existing.cost += r.totalCost;
      existing.sessions += 1;
      dayMap.set(day, existing);
    }

    const byDay = Array.from(dayMap.entries())
      .map(([date, data]) => ({
        date,
        cost: roundCost(data.cost),
        sessions: data.sessions,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Calculate trend
    const trend = computeTrend(byDay);

    // Total
    let total = 0;
    for (const r of filteredRecords) {
      total += r.totalCost;
    }

    return {
      total: roundCost(total),
      byProject,
      byAgent,
      byDay,
      trend,
    };
  }

  /**
   * Compute cost trend from daily data.
   */
  function computeTrend(
    byDay: Array<{ date: string; cost: number }>,
  ): "increasing" | "decreasing" | "stable" {
    if (byDay.length < 3) return "stable";

    // Compare average of last 3 days to average of 3 days before that
    const recentDays = byDay.slice(-3);
    const olderDays = byDay.slice(-6, -3);

    if (olderDays.length === 0) return "stable";

    const recentAvg =
      recentDays.reduce((s, d) => s + d.cost, 0) / recentDays.length;
    const olderAvg =
      olderDays.reduce((s, d) => s + d.cost, 0) / olderDays.length;

    if (olderAvg === 0) return recentAvg > 0 ? "increasing" : "stable";

    const changePercent = ((recentAvg - olderAvg) / olderAvg) * 100;

    if (changePercent > 15) return "increasing";
    if (changePercent < -15) return "decreasing";
    return "stable";
  }

  /**
   * Get optimization suggestions based on historical data.
   */
  async function getSuggestions(): Promise<CostSuggestion[]> {
    const breakdown = await getBreakdown();
    const suggestions: CostSuggestion[] = [];

    // Suggestion 1: Use cheaper models for simple tasks
    for (const agent of breakdown.byAgent) {
      if (
        agent.agentType.includes("opus") ||
        agent.agentType === "claude-code"
      ) {
        if (agent.avgCostPerSession > 0.1 && agent.sessions > 3) {
          suggestions.push({
            type: "use_cheaper_model",
            description: `Consider using a lighter model for ${agent.agentType} tasks. Average cost is $${agent.avgCostPerSession.toFixed(4)} per session.`,
            estimatedSavings: roundCost(agent.cost * 0.4),
            confidence: 0.7,
          });
        }
      }
    }

    // Suggestion 2: Batch tasks if many small sessions
    const smallSessions = breakdown.byAgent.filter(
      (a) => a.avgCostPerSession < 0.01 && a.sessions > 10,
    );
    if (smallSessions.length > 0) {
      const totalSmallCost = smallSessions.reduce((s, a) => s + a.cost, 0);
      suggestions.push({
        type: "batch_tasks",
        description: `${smallSessions.reduce((s, a) => s + a.sessions, 0)} small sessions detected. Batching similar tasks could reduce overhead.`,
        estimatedSavings: roundCost(totalSmallCost * 0.2),
        confidence: 0.6,
      });
    }

    // Suggestion 3: Reduce context if costs are high
    if (breakdown.total > 1.0 && breakdown.trend === "increasing") {
      suggestions.push({
        type: "reduce_context",
        description:
          "Costs are trending up. Consider reducing context window sizes for agents to lower token usage.",
        estimatedSavings: roundCost(breakdown.total * 0.15),
        confidence: 0.5,
      });
    }

    // Suggestion 4: Cache results for repeated patterns
    const projectsWithManySessions = breakdown.byProject.filter(
      (p) => p.sessions > 5,
    );
    if (projectsWithManySessions.length > 0) {
      const highRepeatProject = projectsWithManySessions[0]!;
      suggestions.push({
        type: "cache_results",
        description: `Project "${highRepeatProject.projectName}" has ${highRepeatProject.sessions} sessions. Caching common file analyses could reduce repeat costs.`,
        estimatedSavings: roundCost(highRepeatProject.cost * 0.1),
        confidence: 0.5,
      });
    }

    // Sort by estimated savings
    suggestions.sort((a, b) => b.estimatedSavings - a.estimatedSavings);

    return suggestions;
  }

  /**
   * Predict cost for a planned task based on historical sessions.
   */
  async function estimateCost(
    _taskDescription: string,
    projectId?: string,
  ): Promise<CostEstimate> {
    // Get historical sessions for similar contexts
    const records = await deps.replayStore.list({
      projectId,
      limit: 100,
    });

    // Only use completed sessions with costs
    const completedWithCost = records.filter(
      (r) => r.outcome !== null && r.totalCost > 0,
    );

    if (completedWithCost.length === 0) {
      return {
        estimatedCost: 0.05, // default estimate
        confidence: "low",
        basedOn: 0,
        breakdown: {
          minCost: 0.01,
          maxCost: 0.2,
          avgCost: 0.05,
        },
      };
    }

    const costs = completedWithCost.map((r) => r.totalCost);
    costs.sort((a, b) => a - b);

    const avgCost = costs.reduce((s, c) => s + c, 0) / costs.length;
    const minCost = costs[0]!;
    const maxCost = costs[costs.length - 1]!;

    // Confidence based on sample size
    let confidence: "low" | "medium" | "high";
    if (completedWithCost.length < 5) {
      confidence = "low";
    } else if (completedWithCost.length < 20) {
      confidence = "medium";
    } else {
      confidence = "high";
    }

    return {
      estimatedCost: roundCost(avgCost),
      confidence,
      basedOn: completedWithCost.length,
      breakdown: {
        minCost: roundCost(minCost),
        maxCost: roundCost(maxCost),
        avgCost: roundCost(avgCost),
      },
    };
  }

  return { getBreakdown, getSuggestions, estimateCost };
}

export type CostAnalyzer = ReturnType<typeof createCostAnalyzer>;
