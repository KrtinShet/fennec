import { type DB } from "../lib/db";
import { task } from "@fennec/db";
import { eq, and } from "drizzle-orm";
import { NotFoundError } from "../lib/errors";
import { getEventBus } from "../lib/event-bus";

export async function getTasksByProject({
  db,
  projectId,
  status,
  priority,
}: {
  db: DB;
  projectId: string;
  status?: string;
  priority?: string;
}) {
  const conditions = [eq(task.projectId, projectId)];
  if (status) conditions.push(eq(task.status, status as any));
  if (priority) conditions.push(eq(task.priority, priority as any));

  return db
    .select()
    .from(task)
    .where(and(...conditions));
}

export async function getTaskById({
  db,
  taskId,
  projectId,
}: {
  db: DB;
  taskId: string;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(task)
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)));
  if (!row) throw new NotFoundError("Task", taskId);
  return row;
}

export async function createTask({
  db,
  projectId,
  workspaceId,
  title,
  description,
  priority,
  tags,
  assignedTo,
  sprintId,
  acceptanceCriteria,
}: {
  db: DB;
  projectId: string;
  workspaceId: string;
  title: string;
  description?: string;
  priority?: "low" | "medium" | "high" | "critical";
  tags?: string[];
  assignedTo?: string;
  sprintId?: string;
  acceptanceCriteria?: string;
}) {
  const [created] = await db
    .insert(task)
    .values({
      projectId,
      workspaceId,
      title,
      description,
      priority,
      tags,
      assignedTo,
      sprintId,
      acceptanceCriteria,
    })
    .returning();
  return created;
}

export async function updateTask({
  db,
  taskId,
  projectId,
  updates,
}: {
  db: DB;
  taskId: string;
  projectId: string;
  updates: Partial<{
    status: "pending" | "queued" | "running" | "completed" | "failed";
    priority: "low" | "medium" | "high" | "critical";
    title: string;
    description: string;
    tags: string[];
    assignedTo: string;
    errorMessage: string;
  }>;
}) {
  const [updated] = await db
    .update(task)
    .set(updates)
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)))
    .returning();
  if (!updated) throw new NotFoundError("Task", taskId);

  // Publish task_queued event when status transitions to queued
  if (updates.status === "queued" && updated.workspaceId && updated.projectId) {
    void getEventBus()
      .publish({
        type: "task_queued",
        payload: {
          taskId: updated.id,
          workspaceId: updated.workspaceId,
          projectId: updated.projectId,
          publishedAt: Date.now(),
        },
      })
      .catch((err) => {
        console.error("[task] Event bus publish error:", err);
      });
  }

  return updated;
}

export async function deleteTask({
  db,
  taskId,
  projectId,
}: {
  db: DB;
  taskId: string;
  projectId: string;
}) {
  const [deleted] = await db
    .delete(task)
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)))
    .returning();
  if (!deleted) throw new NotFoundError("Task", taskId);
  return deleted;
}

export async function assignTask({
  db,
  taskId,
  projectId,
  userId,
}: {
  db: DB;
  taskId: string;
  projectId: string;
  userId: string;
}) {
  const [updated] = await db
    .update(task)
    .set({ assignedTo: userId })
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)))
    .returning();
  if (!updated) throw new NotFoundError("Task", taskId);
  return updated;
}

export async function retryTask({
  db,
  taskId,
  projectId,
}: {
  db: DB;
  taskId: string;
  projectId: string;
}) {
  const [updated] = await db
    .update(task)
    .set({ status: "pending", errorMessage: null })
    .where(and(eq(task.id, taskId), eq(task.projectId, projectId)))
    .returning();
  if (!updated) throw new NotFoundError("Task", taskId);
  return updated;
}
