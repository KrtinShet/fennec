import { eq, and } from "drizzle-orm";
import { tasks, taskDependencies, type Database } from "@fennec/db";
import type { TaskStoreRoutes } from "../routes/tasks.js";
import type { TaskStore, TaskRecord } from "../scheduler.js";
import type { ImportTaskStore } from "../import/index.js";

export class DrizzleTaskStore implements TaskStoreRoutes, TaskStore, ImportTaskStore {
  constructor(private db: Database) {}

  // --- TaskStoreRoutes (HTTP API) ---

  async listTasks(filter?: { projectId?: string; status?: string }) {
    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(tasks.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(tasks.status, filter.status as typeof tasks.status.enumValues[number]));
    }

    if (conditions.length === 0) {
      return this.db.select().from(tasks);
    }

    return this.db
      .select()
      .from(tasks)
      .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
  }

  async getTask(id: string) {
    const rows = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.id, id));
    return rows[0] ?? null;
  }

  async createTask(data: Record<string, unknown>) {
    const rows = await this.db
      .insert(tasks)
      .values({
        projectId: data["projectId"] as string,
        title: data["title"] as string,
        description: (data["description"] as string) ?? null,
        status: (data["status"] as typeof tasks.status.enumValues[number]) ?? "open",
        priority: (data["priority"] as typeof tasks.priority.enumValues[number]) ?? "medium",
        workflowType: (data["workflowType"] as typeof tasks.workflowType.enumValues[number]) ?? "full",
        acceptanceCriteria: (data["acceptanceCriteria"] as string) ?? null,
        assignedTo: (data["assignedTo"] as string) ?? null,
      })
      .returning();
    return rows[0]!;
  }

  async updateTask(id: string, data: Record<string, unknown>) {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("title" in data) values["title"] = data["title"];
    if ("description" in data) values["description"] = data["description"];
    if ("status" in data) values["status"] = data["status"];
    if ("priority" in data) values["priority"] = data["priority"];
    if ("workflowType" in data) values["workflowType"] = data["workflowType"];
    if ("acceptanceCriteria" in data) values["acceptanceCriteria"] = data["acceptanceCriteria"];
    if ("assignedTo" in data) values["assignedTo"] = data["assignedTo"];

    const rows = await this.db
      .update(tasks)
      .set(values)
      .where(eq(tasks.id, id))
      .returning();
    return rows[0] ?? null;
  }

  // --- ImportTaskStore ---

  async addDependency(taskId: string, dependsOnTaskId: string): Promise<void> {
    await this.db
      .insert(taskDependencies)
      .values({ taskId, dependsOnTaskId });
  }

  // --- TaskStore (Scheduler) ---

  async listPendingTasks(): Promise<TaskRecord[]> {
    const pendingTasks = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.status, "open"));

    const deps = await this.db
      .select()
      .from(taskDependencies);

    const depsByTask = new Map<string, string[]>();
    for (const dep of deps) {
      const existing = depsByTask.get(dep.taskId) ?? [];
      existing.push(dep.dependsOnTaskId);
      depsByTask.set(dep.taskId, existing);
    }

    return pendingTasks.map((t) => ({
      id: t.id,
      projectId: t.projectId,
      status: t.status,
      priority: t.priority,
      deps: depsByTask.get(t.id) ?? [],
    }));
  }

  async getTaskStatus(taskId: string): Promise<string | null> {
    const rows = await this.db
      .select({ status: tasks.status })
      .from(tasks)
      .where(eq(tasks.id, taskId));
    return rows[0]?.status ?? null;
  }

  async updateTaskStatus(taskId: string, status: string): Promise<void> {
    await this.db
      .update(tasks)
      .set({
        status: status as typeof tasks.status.enumValues[number],
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId));
  }
}
