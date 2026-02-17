import { eq, and, inArray } from "drizzle-orm";
import { sprint, task } from "@fennec/db";
import type { DB } from "../lib/db";
import { NotFoundError, ValidationError } from "../lib/errors";

async function attachTasks(db: DB, sprintIds: string[]) {
  if (!sprintIds.length) return new Map<string, (typeof task.$inferSelect)[]>();
  const rows = await db
    .select({
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      threadId: task.threadId,
      sprintId: task.sprintId,
    })
    .from(task)
    .where(inArray(task.sprintId, sprintIds));
  const map = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = map.get(row.sprintId!) ?? [];
    list.push(row);
    map.set(row.sprintId!, list);
  }
  return map;
}

export async function getSprintsByProject({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  const sprints = await db
    .select()
    .from(sprint)
    .where(eq(sprint.projectId, projectId));
  const taskMap = await attachTasks(
    db,
    sprints.map((s) => s.id),
  );
  return sprints.map((s) => ({ ...s, tasks: taskMap.get(s.id) ?? [] }));
}

export async function getSprintById({
  db,
  sprintId,
  projectId,
}: {
  db: DB;
  sprintId: string;
  projectId: string;
}) {
  const [row] = await db
    .select()
    .from(sprint)
    .where(and(eq(sprint.id, sprintId), eq(sprint.projectId, projectId)));
  if (!row) throw new NotFoundError("Sprint", sprintId);
  const taskMap = await attachTasks(db, [row.id]);
  return { ...row, tasks: taskMap.get(row.id) ?? [] };
}

export async function createSprint({
  db,
  projectId,
  workspaceId,
  name,
  goal,
  description,
  startDate,
  endDate,
  taskIds,
}: {
  db: DB;
  projectId: string;
  workspaceId: string;
  name: string;
  goal?: string;
  description?: string;
  startDate?: Date;
  endDate?: Date;
  taskIds?: string[];
}) {
  const [row] = await db
    .insert(sprint)
    .values({
      projectId,
      workspaceId,
      name,
      goal,
      description,
      startDate,
      endDate,
    })
    .returning();

  if (taskIds?.length) {
    await db
      .update(task)
      .set({ sprintId: row.id })
      .where(inArray(task.id, taskIds));
  }

  const taskMap = await attachTasks(db, [row.id]);
  return { ...row, tasks: taskMap.get(row.id) ?? [] };
}

export async function updateSprint({
  db,
  sprintId,
  projectId,
  updates,
}: {
  db: DB;
  sprintId: string;
  projectId: string;
  updates: Partial<{
    name: string;
    goal: string;
    description: string;
    status: "planning" | "active" | "completed";
    startDate: Date;
    endDate: Date;
  }>;
}) {
  const [row] = await db
    .update(sprint)
    .set(updates)
    .where(and(eq(sprint.id, sprintId), eq(sprint.projectId, projectId)))
    .returning();
  if (!row) throw new NotFoundError("Sprint", sprintId);
  return row;
}

export async function deleteSprint({
  db,
  sprintId,
  projectId,
}: {
  db: DB;
  sprintId: string;
  projectId: string;
}) {
  const [row] = await db
    .delete(sprint)
    .where(and(eq(sprint.id, sprintId), eq(sprint.projectId, projectId)))
    .returning();
  if (!row) throw new NotFoundError("Sprint", sprintId);
  return row;
}

export async function startSprint({
  db,
  sprintId,
  projectId,
}: {
  db: DB;
  sprintId: string;
  projectId: string;
}) {
  const existing = await getSprintById({ db, sprintId, projectId });
  if (existing.status === "active") {
    throw new ValidationError("Sprint is already active");
  }
  if (existing.status === "completed") {
    throw new ValidationError("Cannot start a completed sprint");
  }
  const [row] = await db
    .update(sprint)
    .set({ status: "active", startDate: new Date() })
    .where(and(eq(sprint.id, sprintId), eq(sprint.projectId, projectId)))
    .returning();
  return row;
}

export async function completeSprint({
  db,
  sprintId,
  projectId,
}: {
  db: DB;
  sprintId: string;
  projectId: string;
}) {
  const existing = await getSprintById({ db, sprintId, projectId });
  if (existing.status !== "active") {
    throw new ValidationError("Only active sprints can be completed");
  }
  const [row] = await db
    .update(sprint)
    .set({ status: "completed", endDate: new Date() })
    .where(and(eq(sprint.id, sprintId), eq(sprint.projectId, projectId)))
    .returning();
  return row;
}
