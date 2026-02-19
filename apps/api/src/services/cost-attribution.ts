import { eq, and, gte, sql } from "drizzle-orm";
import { costEvent, thread } from "@fennec/db";
import type { DB } from "../lib/db";
import { estimateCostUsd } from "../lib/pricing";

/**
 * Record a cost event from token usage data.
 * Computes USD estimate from the model pricing table and inserts
 * into the cost_event table scoped to workspace, project, and thread.
 */
export async function recordTokenCost({
  db,
  threadId,
  model,
  inputTokens,
  outputTokens,
  cacheReadTokens = 0,
  metadata,
}: {
  db: DB;
  threadId: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  // Look up thread's workspace and project
  const [threadRow] = await db
    .select({
      workspaceId: thread.workspaceId,
      projectId: thread.projectId,
    })
    .from(thread)
    .where(eq(thread.id, threadId));

  if (!threadRow?.workspaceId || !threadRow?.projectId) {
    console.warn(
      `[cost-attribution] Could not find workspace/project for thread ${threadId}`,
    );
    return;
  }

  const amountUsd = estimateCostUsd(
    model,
    inputTokens,
    outputTokens,
    cacheReadTokens,
  );

  if (amountUsd <= 0 && inputTokens === 0 && outputTokens === 0) {
    return; // Skip zero-cost events
  }

  await db.insert(costEvent).values({
    workspaceId: threadRow.workspaceId,
    projectId: threadRow.projectId,
    threadId,
    type: "worker",
    model,
    inputTokens,
    outputTokens,
    amountUsd: amountUsd.toFixed(6),
    metadata: {
      cacheReadTokens,
      ...metadata,
    },
  });

  console.log(
    `[cost-attribution] Recorded cost: $${amountUsd.toFixed(6)} (model=${model}, in=${inputTokens}, out=${outputTokens}, cache=${cacheReadTokens}) for thread ${threadId}`,
  );
}

/**
 * Aggregate cost summary for a workspace within a time range.
 */
export async function getWorkspaceCostSummary({
  db,
  workspaceId,
  since,
}: {
  db: DB;
  workspaceId: string;
  since?: Date;
}) {
  const conditions = [eq(costEvent.workspaceId, workspaceId)];
  if (since) {
    conditions.push(gte(costEvent.createdAt, since));
  }

  const [result] = await db
    .select({
      totalUsd: sql<number>`coalesce(sum(${costEvent.amountUsd}::numeric), 0)`,
      totalInputTokens: sql<number>`coalesce(sum(${costEvent.inputTokens}), 0)`,
      totalOutputTokens: sql<number>`coalesce(sum(${costEvent.outputTokens}), 0)`,
      eventCount: sql<number>`count(*)`,
    })
    .from(costEvent)
    .where(and(...conditions));

  return {
    totalUsd: Number(result.totalUsd),
    totalInputTokens: Number(result.totalInputTokens),
    totalOutputTokens: Number(result.totalOutputTokens),
    eventCount: Number(result.eventCount),
  };
}
