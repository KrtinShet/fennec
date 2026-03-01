import { eq, and, asc } from "drizzle-orm";
import { taskGroups, tasks, type Database } from "@fennec/db";
import type { TaskGroupStoreRoutes } from "../routes/task-groups.js";

export class DrizzleTaskGroupStore implements TaskGroupStoreRoutes {
  constructor(private db: Database) {}

  async list(filter?: { projectId?: string; status?: string }) {
    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(taskGroups.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(taskGroups.status, filter.status as typeof taskGroups.status.enumValues[number]));
    }

    if (conditions.length === 0) {
      return this.db.select().from(taskGroups);
    }

    return this.db
      .select()
      .from(taskGroups)
      .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
  }

  async get(id: string) {
    const rows = await this.db
      .select()
      .from(taskGroups)
      .where(eq(taskGroups.id, id));
    return rows[0] ?? null;
  }

  async getWithTasks(id: string) {
    const group = await this.get(id);
    if (!group) return null;

    const groupTasks = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.groupId, id))
      .orderBy(asc(tasks.createdAt));

    return { ...group, tasks: groupTasks };
  }

  async create(data: { projectId: string; title: string; description?: string; proposalId?: string }) {
    const rows = await this.db
      .insert(taskGroups)
      .values({
        projectId: data.projectId,
        title: data.title,
        description: data.description ?? null,
        proposalId: data.proposalId ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async update(id: string, data: Record<string, unknown>) {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("title" in data) values["title"] = data["title"];
    if ("description" in data) values["description"] = data["description"];
    if ("status" in data) values["status"] = data["status"];
    if ("branchName" in data) values["branchName"] = data["branchName"];
    if ("prUrl" in data) values["prUrl"] = data["prUrl"];
    if ("proposalId" in data) values["proposalId"] = data["proposalId"];

    const rows = await this.db
      .update(taskGroups)
      .set(values)
      .where(eq(taskGroups.id, id))
      .returning();
    return rows[0] ?? null;
  }

  async addTask(taskId: string, groupId: string) {
    const rows = await this.db
      .update(tasks)
      .set({ groupId, updatedAt: new Date() })
      .where(eq(tasks.id, taskId))
      .returning();
    return rows[0] ?? null;
  }

  async removeTask(taskId: string) {
    const rows = await this.db
      .update(tasks)
      .set({ groupId: null, updatedAt: new Date() })
      .where(eq(tasks.id, taskId))
      .returning();
    return rows[0] ?? null;
  }

  async getGroupTasks(groupId: string) {
    return this.db
      .select()
      .from(tasks)
      .where(eq(tasks.groupId, groupId))
      .orderBy(asc(tasks.createdAt));
  }

  async delete(id: string) {
    const rows = await this.db
      .delete(taskGroups)
      .where(eq(taskGroups.id, id))
      .returning();
    return rows.length > 0;
  }
}
