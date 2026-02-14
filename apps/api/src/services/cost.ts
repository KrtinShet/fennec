import { eq, sql } from "drizzle-orm";
import { costEvent } from "@fennec/db";
import type { DB } from "../lib/db";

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
    const amt = e.amountUsd;
    totalUsd += amt;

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
    },
    timeSeries,
    taskCosts,
    budgetLimit: 0,
  };
}
