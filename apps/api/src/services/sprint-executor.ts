import { eq, and, sql, inArray } from "drizzle-orm";
import { task, sprint, threadMessage } from "@fennec/db";
import type { DB } from "../lib/db";

/**
 * Start executing a sprint: queue all tasks with no unmet dependencies.
 */
export async function startSprintExecution({
  db,
  sprintId,
}: {
  db: DB;
  sprintId: string;
}): Promise<{ queuedCount: number; blockedCount: number }> {
  const sprintTasks = await db
    .select()
    .from(task)
    .where(and(eq(task.sprintId, sprintId), eq(task.status, "pending")));

  let queuedCount = 0;
  let blockedCount = 0;

  for (const t of sprintTasks) {
    const deps = (t.dependencies as string[]) ?? [];

    if (deps.length === 0) {
      await db.update(task).set({ status: "queued" }).where(eq(task.id, t.id));
      queuedCount++;
    } else {
      const depStatuses = await db
        .select({ id: task.id, status: task.status })
        .from(task)
        .where(inArray(task.id, deps));

      const allCompleted =
        depStatuses.length === deps.length &&
        depStatuses.every((d) => d.status === "completed");

      if (allCompleted) {
        await db
          .update(task)
          .set({ status: "queued" })
          .where(eq(task.id, t.id));
        queuedCount++;
      } else {
        blockedCount++;
      }
    }
  }

  console.log(
    `[sprint-executor] Sprint ${sprintId}: queued=${queuedCount}, blocked=${blockedCount}`,
  );
  return { queuedCount, blockedCount };
}

/**
 * Get sprint progress: task counts by status, completion percentage, total cost.
 */
export async function getSprintProgress({
  db,
  sprintId,
}: {
  db: DB;
  sprintId: string;
}): Promise<{
  total: number;
  pending: number;
  queued: number;
  running: number;
  completed: number;
  failed: number;
  completionPercentage: number;
  totalCost: number;
}> {
  const sprintTasks = await db
    .select({
      status: task.status,
      actualCost: task.actualCost,
    })
    .from(task)
    .where(eq(task.sprintId, sprintId));

  const counts = {
    total: sprintTasks.length,
    pending: 0,
    queued: 0,
    running: 0,
    completed: 0,
    failed: 0,
  };

  let totalCost = 0;

  for (const t of sprintTasks) {
    const s = t.status as keyof typeof counts;
    if (s in counts && s !== "total") {
      counts[s]++;
    }
    if (t.actualCost) {
      totalCost += parseFloat(t.actualCost);
    }
  }

  const completionPercentage =
    counts.total > 0
      ? Math.round(((counts.completed + counts.failed) / counts.total) * 100)
      : 0;

  return { ...counts, completionPercentage, totalCost };
}

/**
 * Insert a sprint completion summary message into the associated thread.
 */
export async function insertSprintCompletionMessage({
  db,
  sprintId,
}: {
  db: DB;
  sprintId: string;
}): Promise<void> {
  const [sprintRow] = await db
    .select()
    .from(sprint)
    .where(eq(sprint.id, sprintId));
  if (!sprintRow) return;

  const progress = await getSprintProgress({ db, sprintId });

  const [taskWithThread] = await db
    .select({ threadId: task.threadId })
    .from(task)
    .where(and(eq(task.sprintId, sprintId), sql`${task.threadId} IS NOT NULL`))
    .limit(1);

  if (!taskWithThread?.threadId) return;

  const duration =
    sprintRow.startDate && sprintRow.endDate
      ? Math.round(
          (sprintRow.endDate.getTime() - sprintRow.startDate.getTime()) /
            1000 /
            60,
        )
      : null;

  const summary = [
    `Sprint "${sprintRow.name}" completed.`,
    `Tasks: ${progress.completed} passed, ${progress.failed} failed (${progress.total} total)`,
    progress.totalCost > 0
      ? `Total cost: $${progress.totalCost.toFixed(2)}`
      : null,
    duration ? `Duration: ${duration} minutes` : null,
  ]
    .filter(Boolean)
    .join("\n");

  await db.insert(threadMessage).values({
    threadId: taskWithThread.threadId,
    role: "system",
    content: summary,
    source: "system",
    metadata: {
      type: "sprint_completed",
      sprintId,
      progress,
    },
  });
}
