import { and, eq, gte, lte, sql } from "drizzle-orm";
import { costEvent, thread } from "@fennec/db";
import type { DB } from "../lib/db";

// ─── Helpers ────────────────────────────────────────────────────────────────

interface TimeRange {
  from?: Date;
  to?: Date;
}

function timeRangeConditions(range?: TimeRange) {
  const conditions = [];
  if (range?.from) conditions.push(gte(costEvent.createdAt, range.from));
  if (range?.to) conditions.push(lte(costEvent.createdAt, range.to));
  return conditions;
}

// ─── Cost by Project ────────────────────────────────────────────────────────

export async function getCostsByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  const events = await db
    .select()
    .from(costEvent)
    .where(eq(costEvent.projectId, projectId));

  let totalUsd = 0;
  let workerUsd = 0;
  let brainUsd = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const taskIds = new Set<string>();
  const dateMap = new Map<
    string,
    { worker_usd: number; brain_usd: number; total_usd: number }
  >();
  const taskMap = new Map<
    string,
    { total_usd: number; worker_usd: number; brain_usd: number }
  >();

  for (const e of events) {
    const amt = Number(e.amountUsd);
    totalUsd += amt;
    totalInputTokens += e.inputTokens ?? 0;
    totalOutputTokens += e.outputTokens ?? 0;

    if (e.type === "worker") workerUsd += amt;
    else if (e.type === "brain") brainUsd += amt;

    if (e.taskId) {
      taskIds.add(e.taskId);
      const existing = taskMap.get(e.taskId) ?? {
        total_usd: 0,
        worker_usd: 0,
        brain_usd: 0,
      };
      existing.total_usd += amt;
      if (e.type === "worker") existing.worker_usd += amt;
      else if (e.type === "brain") existing.brain_usd += amt;
      taskMap.set(e.taskId, existing);
    }

    const dateKey = e.createdAt.toISOString().slice(0, 10);
    const dayEntry = dateMap.get(dateKey) ?? {
      worker_usd: 0,
      brain_usd: 0,
      total_usd: 0,
    };
    dayEntry.total_usd += amt;
    if (e.type === "worker") dayEntry.worker_usd += amt;
    else if (e.type === "brain") dayEntry.brain_usd += amt;
    dateMap.set(dateKey, dayEntry);
  }

  const timeSeries = Array.from(dateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vals]) => ({ date, ...vals }));

  const taskCosts = Array.from(taskMap.entries()).map(([task_id, vals]) => ({
    task_id,
    ...vals,
  }));

  return {
    summary: {
      total_usd: totalUsd,
      worker_usd: workerUsd,
      brain_usd: brainUsd,
      task_count: taskIds.size,
      input_tokens: totalInputTokens,
      output_tokens: totalOutputTokens,
    },
    timeSeries,
    taskCosts,
    budgetLimit: 0,
  };
}

// ─── Cost by Workspace ──────────────────────────────────────────────────────

export async function getCostByWorkspace({
  db,
  workspaceId,
  timeRange,
}: {
  db: DB;
  workspaceId: string;
  timeRange?: TimeRange;
}) {
  const conditions = [
    eq(costEvent.workspaceId, workspaceId),
    ...timeRangeConditions(timeRange),
  ];

  const [result] = await db
    .select({
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      totalInputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      totalOutputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .where(and(...conditions));

  return {
    total_usd: Number(result.totalUsd),
    input_tokens: Number(result.totalInputTokens),
    output_tokens: Number(result.totalOutputTokens),
    event_count: Number(result.eventCount),
  };
}

// ─── Cost by Thread ─────────────────────────────────────────────────────────

export async function getCostByThread({
  db,
  threadId,
}: {
  db: DB;
  threadId: string;
}) {
  const [result] = await db
    .select({
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      totalInputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      totalOutputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .where(eq(costEvent.threadId, threadId));

  return {
    total_usd: Number(result.totalUsd),
    input_tokens: Number(result.totalInputTokens),
    output_tokens: Number(result.totalOutputTokens),
    event_count: Number(result.eventCount),
  };
}

// ─── Cost by Time Period ────────────────────────────────────────────────────

export async function getCostByTimePeriod({
  db,
  workspaceId,
  groupBy,
  timeRange,
}: {
  db: DB;
  workspaceId: string;
  groupBy: "day" | "week" | "month";
  timeRange?: TimeRange;
}) {
  const truncExpr =
    groupBy === "day"
      ? sql`date_trunc('day', ${costEvent.createdAt})`
      : groupBy === "week"
        ? sql`date_trunc('week', ${costEvent.createdAt})`
        : sql`date_trunc('month', ${costEvent.createdAt})`;

  const conditions = [
    eq(costEvent.workspaceId, workspaceId),
    ...timeRangeConditions(timeRange),
  ];

  const rows = await db
    .select({
      period: sql<string>`${truncExpr}::text`.as("period"),
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      inputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      outputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .where(and(...conditions))
    .groupBy(sql`${truncExpr}`)
    .orderBy(sql`${truncExpr}`);

  return rows.map((r) => ({
    period: r.period,
    total_usd: Number(r.totalUsd),
    input_tokens: Number(r.inputTokens),
    output_tokens: Number(r.outputTokens),
    event_count: Number(r.eventCount),
  }));
}

// ─── Cost by Model ──────────────────────────────────────────────────────────

export async function getCostByModel({
  db,
  workspaceId,
  timeRange,
}: {
  db: DB;
  workspaceId: string;
  timeRange?: TimeRange;
}) {
  const conditions = [
    eq(costEvent.workspaceId, workspaceId),
    ...timeRangeConditions(timeRange),
  ];

  const rows = await db
    .select({
      model: costEvent.model,
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      inputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      outputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .where(and(...conditions))
    .groupBy(costEvent.model)
    .orderBy(sql`sum(${costEvent.amountUsd}) desc`);

  return rows.map((r) => ({
    model: r.model ?? "unknown",
    total_usd: Number(r.totalUsd),
    input_tokens: Number(r.inputTokens),
    output_tokens: Number(r.outputTokens),
    event_count: Number(r.eventCount),
  }));
}

// ─── Usage Summary (cost + tokens + budget context) ────────────────────────

export async function getWorkspaceUsageSummary({
  db,
  workspaceId,
  from,
  to,
  groupBy = "day",
}: {
  db: DB;
  workspaceId: string;
  from?: Date;
  to?: Date;
  groupBy?: "day" | "week" | "month";
}) {
  const timeRange = { from, to };

  const [totals, byModel, timeSeries] = await Promise.all([
    getCostByWorkspace({ db, workspaceId, timeRange }),
    getCostByModel({ db, workspaceId, timeRange }),
    getCostByTimePeriod({ db, workspaceId, groupBy, timeRange }),
  ]);

  return { totals, byModel, timeSeries };
}

// ─── Per-Thread Breakdown (top consumers) ──────────────────────────────────

export async function getWorkspaceUsageBreakdown({
  db,
  workspaceId,
  from,
  to,
  limit = 20,
}: {
  db: DB;
  workspaceId: string;
  from?: Date;
  to?: Date;
  limit?: number;
}) {
  const conditions = [
    eq(costEvent.workspaceId, workspaceId),
    ...timeRangeConditions({ from, to }),
  ];

  const rows = await db
    .select({
      threadId: costEvent.threadId,
      threadTitle: thread.title,
      projectId: costEvent.projectId,
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}), 0)`,
      inputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      outputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .leftJoin(thread, eq(costEvent.threadId, thread.id))
    .where(and(...conditions))
    .groupBy(costEvent.threadId, thread.title, costEvent.projectId)
    .orderBy(sql`sum(${costEvent.amountUsd}) desc`)
    .limit(limit);

  return rows.map((r) => ({
    thread_id: r.threadId,
    thread_title: r.threadTitle ?? "Untitled",
    project_id: r.projectId,
    total_usd: Number(r.totalUsd),
    input_tokens: Number(r.inputTokens),
    output_tokens: Number(r.outputTokens),
    event_count: Number(r.eventCount),
  }));
}

// ─── Insert Cost Event ──────────────────────────────────────────────────────

export async function insertCostEvent({
  db,
  data,
}: {
  db: DB;
  data: {
    workspaceId: string;
    projectId: string;
    threadId: string;
    taskId?: string | null;
    type: string;
    model?: string | null;
    inputTokens?: number;
    outputTokens?: number;
    amountUsd: number;
    metadata?: Record<string, unknown>;
  };
}) {
  const [inserted] = await db
    .insert(costEvent)
    .values({
      workspaceId: data.workspaceId,
      projectId: data.projectId,
      threadId: data.threadId,
      taskId: data.taskId ?? null,
      type: data.type,
      model: data.model ?? null,
      inputTokens: data.inputTokens ?? 0,
      outputTokens: data.outputTokens ?? 0,
      amountUsd: String(data.amountUsd),
      metadata: data.metadata ?? null,
    })
    .returning();

  return inserted;
}
