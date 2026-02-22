import { eq, and, sql, desc, gte, lte } from "drizzle-orm";
import {
  subscription,
  userCredit,
  userCreditBalance,
  usageRecord,
  costEvent,
  project,
} from "@fennec/db";
import type { DB } from "../lib/db";

type SubscriptionTier = "free" | "pro" | "team";
type SubscriptionStatus =
  | "active"
  | "past_due"
  | "cancelled"
  | "trialing"
  | "incomplete";
const TOKENS_PER_CREDIT = 1000;

// ─── Subscription Service ───────────────────────────────────────────────────

export async function getSubscription({
  db,
  workspaceId,
}: {
  db: DB;
  workspaceId: string;
}) {
  const [sub] = await db
    .select()
    .from(subscription)
    .where(eq(subscription.workspaceId, workspaceId))
    .limit(1);
  return sub ?? null;
}

export async function getSubscriptionByStripeId({
  db,
  stripeSubscriptionId,
}: {
  db: DB;
  stripeSubscriptionId: string;
}) {
  const [sub] = await db
    .select()
    .from(subscription)
    .where(eq(subscription.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  return sub ?? null;
}

export async function getSubscriptionByStripeCustomerId({
  db,
  stripeCustomerId,
}: {
  db: DB;
  stripeCustomerId: string;
}) {
  const [sub] = await db
    .select()
    .from(subscription)
    .where(eq(subscription.stripeCustomerId, stripeCustomerId))
    .limit(1);
  return sub ?? null;
}

export async function createSubscription({
  db,
  workspaceId,
  userId,
  tier,
  stripeCustomerId,
  stripeSubscriptionId,
  stripePriceId,
  currentPeriodStart,
  currentPeriodEnd,
}: {
  db: DB;
  workspaceId: string;
  userId: string;
  tier: SubscriptionTier;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
}) {
  const [sub] = await db
    .insert(subscription)
    .values({
      workspaceId,
      userId,
      tier,
      status: "active",
      stripeCustomerId: stripeCustomerId ?? null,
      stripeSubscriptionId: stripeSubscriptionId ?? null,
      stripePriceId: stripePriceId ?? null,
      currentPeriodStart: currentPeriodStart ?? null,
      currentPeriodEnd: currentPeriodEnd ?? null,
    })
    .returning();
  return sub;
}

export async function updateSubscription({
  db,
  id,
  updates,
}: {
  db: DB;
  id: string;
  updates: Partial<{
    tier: SubscriptionTier;
    status: SubscriptionStatus;
    stripePriceId: string;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
  }>;
}) {
  const [sub] = await db
    .update(subscription)
    .set(updates)
    .where(eq(subscription.id, id))
    .returning();
  return sub;
}

// ─── Credit Service ─────────────────────────────────────────────────────────

export async function getCreditBalance({
  db,
  userId,
}: {
  db: DB;
  userId: string;
}) {
  const [balance] = await db
    .select()
    .from(userCreditBalance)
    .where(eq(userCreditBalance.userId, userId))
    .limit(1);
  return (
    balance ?? {
      userId,
      balance: "0",
      autoReloadEnabled: false,
      autoReloadThreshold: "10",
      autoReloadAmount: 100,
    }
  );
}

export async function getCreditHistory({
  db,
  userId,
  limit = 20,
}: {
  db: DB;
  userId: string;
  limit?: number;
}) {
  return db
    .select()
    .from(userCredit)
    .where(eq(userCredit.userId, userId))
    .orderBy(desc(userCredit.createdAt))
    .limit(limit);
}

export async function grantCredits({
  db,
  userId,
  amount,
  type,
  description,
  taskId,
}: {
  db: DB;
  userId: string;
  amount: number;
  type: "signup_bonus" | "purchase" | "auto_reload" | "refund";
  description?: string;
  taskId?: string;
}) {
  // Insert credit record
  await db.insert(userCredit).values({
    userId,
    amount: String(amount),
    type,
    description: description ?? null,
    taskId: taskId ?? null,
  });

  // Upsert balance
  await db
    .insert(userCreditBalance)
    .values({ userId, balance: String(amount) })
    .onConflictDoUpdate({
      target: userCreditBalance.userId,
      set: {
        balance: sql`${userCreditBalance.balance} + ${amount}`,
      },
    });
}

export async function deductCredits({
  db,
  userId,
  tokenCount,
  taskId,
  description,
}: {
  db: DB;
  userId: string;
  tokenCount: number;
  taskId?: string;
  description?: string;
}) {
  const creditsToDeduct = Math.ceil(tokenCount / TOKENS_PER_CREDIT);

  // Check balance
  const current = await getCreditBalance({ db, userId });
  const currentBalance = Number(current.balance);
  if (currentBalance < creditsToDeduct) {
    throw new Error(
      `Insufficient credits. Need ${creditsToDeduct}, have ${currentBalance}`,
    );
  }

  // Insert deduction record (negative amount)
  await db.insert(userCredit).values({
    userId,
    amount: String(-creditsToDeduct),
    type: "deduction",
    description: description ?? `Token usage: ${tokenCount} tokens`,
    taskId: taskId ?? null,
  });

  // Update balance
  await db
    .update(userCreditBalance)
    .set({
      balance: sql`${userCreditBalance.balance} - ${creditsToDeduct}`,
    })
    .where(eq(userCreditBalance.userId, userId));

  return {
    deducted: creditsToDeduct,
    remaining: currentBalance - creditsToDeduct,
  };
}

export async function updateAutoReloadSettings({
  db,
  userId,
  enabled,
  threshold,
  amount,
}: {
  db: DB;
  userId: string;
  enabled?: boolean;
  threshold?: number;
  amount?: number;
}) {
  await db
    .insert(userCreditBalance)
    .values({
      userId,
      balance: "0",
      autoReloadEnabled: enabled ?? false,
      autoReloadThreshold: String(threshold ?? 10),
      autoReloadAmount: amount ?? 100,
    })
    .onConflictDoUpdate({
      target: userCreditBalance.userId,
      set: {
        ...(enabled !== undefined && { autoReloadEnabled: enabled }),
        ...(threshold !== undefined && {
          autoReloadThreshold: String(threshold),
        }),
        ...(amount !== undefined && { autoReloadAmount: amount }),
      },
    });
}

// ─── Usage Service ──────────────────────────────────────────────────────────

export async function getWorkspaceUsage({
  db,
  workspaceId,
  startDate,
  endDate,
}: {
  db: DB;
  workspaceId: string;
  startDate: Date;
  endDate: Date;
}) {
  const result = await db
    .select({
      totalTokens: sql<number>`coalesce(sum(${costEvent.inputTokens} + ${costEvent.outputTokens}), 0)`,
      totalCostUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      taskCount: sql<number>`count(distinct ${costEvent.taskId})`,
    })
    .from(costEvent)
    .where(
      and(
        eq(costEvent.workspaceId, workspaceId),
        gte(costEvent.createdAt, startDate),
        lte(costEvent.createdAt, endDate),
      ),
    );

  return result[0] ?? { totalTokens: 0, totalCostUsd: 0, taskCount: 0 };
}

export async function getUsageTimeSeries({
  db,
  workspaceId,
  startDate,
  endDate,
  granularity = "day",
}: {
  db: DB;
  workspaceId: string;
  startDate: Date;
  endDate: Date;
  granularity?: "day" | "week" | "month";
}) {
  const truncFn =
    granularity === "month"
      ? sql`date_trunc('month', ${costEvent.createdAt})`
      : granularity === "week"
        ? sql`date_trunc('week', ${costEvent.createdAt})`
        : sql`date_trunc('day', ${costEvent.createdAt})`;

  return db
    .select({
      period: truncFn.as("period"),
      totalTokens:
        sql<number>`coalesce(sum(${costEvent.inputTokens} + ${costEvent.outputTokens}), 0)`.as(
          "total_tokens",
        ),
      totalCostUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`.as(
        "total_cost_usd",
      ),
      taskCount: sql<number>`count(distinct ${costEvent.taskId})`.as(
        "task_count",
      ),
    })
    .from(costEvent)
    .where(
      and(
        eq(costEvent.workspaceId, workspaceId),
        gte(costEvent.createdAt, startDate),
        lte(costEvent.createdAt, endDate),
      ),
    )
    .groupBy(truncFn)
    .orderBy(truncFn);
}

export async function recordUsage({
  db,
  workspaceId,
  userId,
  periodStart,
  periodEnd,
  totalTokens,
  totalCostUsd,
  taskCount,
}: {
  db: DB;
  workspaceId: string;
  userId: string;
  periodStart: Date;
  periodEnd: Date;
  totalTokens: number;
  totalCostUsd: number;
  taskCount: number;
}) {
  const [record] = await db
    .insert(usageRecord)
    .values({
      workspaceId,
      userId,
      periodStart,
      periodEnd,
      totalTokens,
      totalCostUsd: String(totalCostUsd),
      taskCount,
    })
    .returning();
  return record;
}

export async function markUsageReported({ db, id }: { db: DB; id: string }) {
  await db
    .update(usageRecord)
    .set({ reportedToStripe: true })
    .where(eq(usageRecord.id, id));
}

export async function getProjectBreakdown({
  db,
  workspaceId,
  startDate,
  endDate,
}: {
  db: DB;
  workspaceId: string;
  startDate: Date;
  endDate: Date;
}) {
  return db
    .select({
      projectId: costEvent.projectId,
      projectName: project.name,
      totalCostUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`.as(
        "total_cost_usd",
      ),
      taskCount: sql<number>`count(distinct ${costEvent.taskId})`.as(
        "task_count",
      ),
      tokenCount:
        sql<number>`coalesce(sum(${costEvent.inputTokens} + ${costEvent.outputTokens}), 0)`.as(
          "token_count",
        ),
    })
    .from(costEvent)
    .innerJoin(project, eq(costEvent.projectId, project.id))
    .where(
      and(
        eq(costEvent.workspaceId, workspaceId),
        gte(costEvent.createdAt, startDate),
        lte(costEvent.createdAt, endDate),
      ),
    )
    .groupBy(costEvent.projectId, project.name)
    .orderBy(desc(sql`sum(${costEvent.amountUsd})`));
}
