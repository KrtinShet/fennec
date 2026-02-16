import { eq, and, sql, inArray } from "drizzle-orm";
import { task, threadMessage, sprint, workspaceMember } from "@fennec/db";
import type { DB } from "../lib/db";
import { getChannelManager } from "../lib/realtime";
import {
  broadcastTaskUpdate,
  broadcastSprintUpdate,
  broadcastToWorkspaceMembers,
} from "@fennec/realtime";

/**
 * After a task completes, find all dependent tasks and queue those
 * whose dependencies are all now completed.
 */
export async function cascadeFromCompletedTask({
  db,
  taskId,
}: {
  db: DB;
  taskId: string;
}): Promise<{ unblocked: string[] }> {
  // Get the completed task
  const [completedTask] = await db
    .select()
    .from(task)
    .where(eq(task.id, taskId));

  if (!completedTask) return { unblocked: [] };

  // Find all tasks that list this taskId in their dependencies
  // Use raw SQL since dependencies is jsonb
  const dependentTasks = await db
    .select()
    .from(task)
    .where(sql`${task.dependencies}::jsonb ? ${taskId}`);

  const unblockedIds: string[] = [];

  for (const depTask of dependentTasks) {
    // Skip tasks that aren't pending (already queued, running, etc.)
    if (depTask.status !== "pending") continue;

    const deps = (depTask.dependencies as string[]) ?? [];
    if (deps.length === 0) continue;

    // Check if ALL dependencies are now completed
    const depStatuses = await db
      .select({ id: task.id, status: task.status })
      .from(task)
      .where(inArray(task.id, deps));

    const allCompleted = depStatuses.every((d) => d.status === "completed");

    if (allCompleted) {
      // Transition to queued
      await db
        .update(task)
        .set({ status: "queued" })
        .where(eq(task.id, depTask.id));

      unblockedIds.push(depTask.id);

      // Broadcast task status change to workspace members
      try {
        const cm = getChannelManager();
        const members = await db
          .select({ userId: workspaceMember.userId })
          .from(workspaceMember)
          .where(eq(workspaceMember.workspaceId, depTask.workspaceId));

        for (const member of members) {
          broadcastTaskUpdate(cm, member.userId, depTask.id, "status", {
            taskTitle: depTask.title,
            oldValue: "pending",
            newValue: "queued",
          });
        }
      } catch {
        // fire-and-forget
      }
    }
  }

  // Check if sprint should auto-complete
  if (completedTask.sprintId) {
    await checkSprintAutoComplete({ db, sprintId: completedTask.sprintId });
  }

  return { unblocked: unblockedIds };
}

/**
 * Handle a failed task: insert error message into thread,
 * but don't block sibling tasks (only direct dependents stay blocked).
 */
export async function handleFailedTask({
  db,
  taskId,
  errorMessage,
}: {
  db: DB;
  taskId: string;
  errorMessage: string;
}): Promise<void> {
  const [failedTask] = await db.select().from(task).where(eq(task.id, taskId));

  if (!failedTask) return;

  // Insert error message into thread if the task has one
  if (failedTask.threadId) {
    await db.insert(threadMessage).values({
      threadId: failedTask.threadId,
      role: "system",
      content: `Task "${failedTask.title}" failed: ${errorMessage}`,
      metadata: {
        type: "task_failed",
        taskId: failedTask.id,
        error: errorMessage,
      },
    });
  }

  // Broadcast failure to workspace members
  try {
    const cm = getChannelManager();
    const members = await db
      .select({ userId: workspaceMember.userId })
      .from(workspaceMember)
      .where(eq(workspaceMember.workspaceId, failedTask.workspaceId));

    for (const member of members) {
      broadcastTaskUpdate(cm, member.userId, failedTask.id, "status", {
        taskTitle: failedTask.title,
        oldValue: "running",
        newValue: "failed",
      });
    }
  } catch {
    // fire-and-forget
  }

  // Check sprint auto-complete (failed is also terminal)
  if (failedTask.sprintId) {
    await checkSprintAutoComplete({ db, sprintId: failedTask.sprintId });
  }
}

/**
 * Check if all tasks in a sprint are terminal (completed/failed).
 * If so, auto-complete the sprint.
 */
async function checkSprintAutoComplete({
  db,
  sprintId,
}: {
  db: DB;
  sprintId: string;
}): Promise<void> {
  const sprintTasks = await db
    .select({ status: task.status })
    .from(task)
    .where(eq(task.sprintId, sprintId));

  if (sprintTasks.length === 0) return;

  const allTerminal = sprintTasks.every(
    (t) => t.status === "completed" || t.status === "failed",
  );

  if (allTerminal) {
    // Check sprint is currently active
    const [sprintRow] = await db
      .select()
      .from(sprint)
      .where(and(eq(sprint.id, sprintId), eq(sprint.status, "active")));

    if (sprintRow) {
      await db
        .update(sprint)
        .set({ status: "completed", endDate: new Date() })
        .where(eq(sprint.id, sprintId));

      console.log(
        `[task-cascade] Sprint ${sprintId} auto-completed (all tasks terminal)`,
      );

      // Broadcast sprint completion to workspace members
      try {
        const cm = getChannelManager();
        const members = await db
          .select({ userId: workspaceMember.userId })
          .from(workspaceMember)
          .where(eq(workspaceMember.workspaceId, sprintRow.workspaceId));

        for (const member of members) {
          broadcastSprintUpdate(
            cm,
            member.userId,
            sprintId,
            "completed",
            sprintRow.name,
          );
        }
      } catch {
        // fire-and-forget
      }
    }
  }
}
