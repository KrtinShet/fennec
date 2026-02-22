import { eq, gte, and, sql } from "drizzle-orm";
import { costEvent, workspace } from "@fennec/db";
import type { DB } from "../lib/db";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface BudgetUtilization {
  daily: { spent: number; limit: number | null; percent: number };
  weekly: { spent: number; limit: number | null; percent: number };
  monthly: { spent: number; limit: number | null; percent: number };
  isExceeded: boolean;
  warningLevel: "ok" | "warning" | "critical" | "exceeded";
}

export interface BudgetCheckResult {
  allowed: boolean;
  reason?: string;
  suggestedModel?: string;
  utilization: BudgetUtilization;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function startOfDay(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d;
}

function startOfMonth(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d;
}

async function getSpentSince(
  db: DB,
  workspaceId: string,
  since: Date,
): Promise<number> {
  const [result] = await db
    .select({
      total: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
    })
    .from(costEvent)
    .where(
      and(
        eq(costEvent.workspaceId, workspaceId),
        gte(costEvent.createdAt, since),
      ),
    );
  return Number(result.total);
}

function calcPercent(spent: number, limit: number | null): number {
  if (!limit || limit <= 0) return 0;
  return Math.round((spent / limit) * 100);
}

function getWarningLevel(
  utilization: BudgetUtilization,
): "ok" | "warning" | "critical" | "exceeded" {
  const percents = [
    utilization.daily.percent,
    utilization.weekly.percent,
    utilization.monthly.percent,
  ].filter((p) => p > 0);

  if (percents.length === 0) return "ok";
  const max = Math.max(...percents);
  if (max >= 100) return "exceeded";
  if (max >= 90) return "critical";
  if (max >= 80) return "warning";
  return "ok";
}

// ─── Budget Utilization ─────────────────────────────────────────────────────

export async function checkBudgetUtilization({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}): Promise<BudgetUtilization> {
  // Fetch workspace budget limits
  const [ws] = await db
    .select({
      budgetDailyUsd: workspace.budgetDailyUsd,
      budgetWeeklyUsd: workspace.budgetWeeklyUsd,
      budgetMonthlyUsd: workspace.budgetMonthlyUsd,
    })
    .from(workspace)
    .where(eq(workspace.id, workspaceId));

  if (!ws) {
    return {
      daily: { spent: 0, limit: null, percent: 0 },
      weekly: { spent: 0, limit: null, percent: 0 },
      monthly: { spent: 0, limit: null, percent: 0 },
      isExceeded: false,
      warningLevel: "ok",
    };
  }

  const [dailySpent, weeklySpent, monthlySpent] = await Promise.all([
    getSpentSince(db, workspaceId, startOfDay()),
    getSpentSince(db, workspaceId, startOfWeek()),
    getSpentSince(db, workspaceId, startOfMonth()),
  ]);

  const dailyLimit = ws.budgetDailyUsd ? Number(ws.budgetDailyUsd) : null;
  const weeklyLimit = ws.budgetWeeklyUsd ? Number(ws.budgetWeeklyUsd) : null;
  const monthlyLimit = ws.budgetMonthlyUsd
    ? Number(ws.budgetMonthlyUsd)
    : null;

  const daily = {
    spent: dailySpent,
    limit: dailyLimit,
    percent: calcPercent(dailySpent, dailyLimit),
  };
  const weekly = {
    spent: weeklySpent,
    limit: weeklyLimit,
    percent: calcPercent(weeklySpent, weeklyLimit),
  };
  const monthly = {
    spent: monthlySpent,
    limit: monthlyLimit,
    percent: calcPercent(monthlySpent, monthlyLimit),
  };

  const isExceeded =
    daily.percent >= 100 || weekly.percent >= 100 || monthly.percent >= 100;

  const utilization: BudgetUtilization = {
    daily,
    weekly,
    monthly,
    isExceeded,
    warningLevel: "ok",
  };
  utilization.warningLevel = getWarningLevel(utilization);

  return utilization;
}

// ─── Budget Check (for dispatch) ────────────────────────────────────────────

const MODEL_DOWNGRADE_ORDER = [
  "claude-opus-4-6",
  "claude-sonnet-4-5-20250929",
  "claude-haiku-4-5-20251001",
];

export async function checkBudgetForDispatch({
  db,
  workspaceId,
  requestedModel,
}: {
  db: DB;
  workspaceId: string;
  requestedModel?: string;
}): Promise<BudgetCheckResult> {
  const utilization = await checkBudgetUtilization({ db, workspaceId });

  // Fetch workspace settings
  const [ws] = await db
    .select({
      budgetHardStop: workspace.budgetHardStop,
      budgetAutoDowngrade: workspace.budgetAutoDowngrade,
    })
    .from(workspace)
    .where(eq(workspace.id, workspaceId));

  // Hard stop check
  if (ws?.budgetHardStop && utilization.isExceeded) {
    return {
      allowed: false,
      reason: "Budget limit exceeded. Execution blocked by hard stop.",
      utilization,
    };
  }

  // Auto-downgrade check
  if (ws?.budgetAutoDowngrade && requestedModel) {
    const maxPercent = Math.max(
      utilization.daily.percent,
      utilization.weekly.percent,
      utilization.monthly.percent,
    );

    if (maxPercent >= 90) {
      const suggestedModel = MODEL_DOWNGRADE_ORDER[2]; // Haiku
      if (requestedModel !== suggestedModel) {
        return {
          allowed: true,
          suggestedModel,
          reason: `Budget at ${maxPercent}% - auto-downgraded to Haiku`,
          utilization,
        };
      }
    } else if (maxPercent >= 80) {
      const currentIdx = MODEL_DOWNGRADE_ORDER.indexOf(requestedModel);
      if (currentIdx === 0) {
        const suggestedModel = MODEL_DOWNGRADE_ORDER[1]; // Sonnet
        return {
          allowed: true,
          suggestedModel,
          reason: `Budget at ${maxPercent}% - auto-downgraded to Sonnet`,
          utilization,
        };
      }
    }
  }

  return { allowed: true, utilization };
}

// ─── Update Budget Settings ─────────────────────────────────────────────────

export async function updateBudgetSettings({
  db,
  workspaceId,
  settings,
}: {
  db: DB;
  workspaceId: string;
  settings: {
    budgetDailyUsd?: number | null;
    budgetWeeklyUsd?: number | null;
    budgetMonthlyUsd?: number | null;
    budgetHardStop?: boolean;
    budgetAutoDowngrade?: boolean;
  };
}) {
  const [updated] = await db
    .update(workspace)
    .set({
      ...(settings.budgetDailyUsd !== undefined && {
        budgetDailyUsd:
          settings.budgetDailyUsd != null
            ? String(settings.budgetDailyUsd)
            : null,
      }),
      ...(settings.budgetWeeklyUsd !== undefined && {
        budgetWeeklyUsd:
          settings.budgetWeeklyUsd != null
            ? String(settings.budgetWeeklyUsd)
            : null,
      }),
      ...(settings.budgetMonthlyUsd !== undefined && {
        budgetMonthlyUsd:
          settings.budgetMonthlyUsd != null
            ? String(settings.budgetMonthlyUsd)
            : null,
      }),
      ...(settings.budgetHardStop !== undefined && {
        budgetHardStop: settings.budgetHardStop,
      }),
      ...(settings.budgetAutoDowngrade !== undefined && {
        budgetAutoDowngrade: settings.budgetAutoDowngrade,
      }),
    })
    .where(eq(workspace.id, workspaceId))
    .returning();

  return updated;
}
