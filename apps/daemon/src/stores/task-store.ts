import { eq, and, inArray } from "drizzle-orm";
import { tasks, taskDependencies, projects, type Database } from "@fennec/db";
import type { TaskStoreRoutes, DependencyStoreRoutes } from "../routes/tasks.js";
import type { TaskStore, TaskRecord } from "../scheduler.js";
import type { ImportTaskStore } from "../import/index.js";

export class DrizzleTaskStore implements TaskStoreRoutes, DependencyStoreRoutes, TaskStore, ImportTaskStore {
  constructor(private db: Database) {}

  // --- TaskStoreRoutes (HTTP API) ---

  async listTasks(filter?: { projectId?: string; status?: string; priority?: string; orgId?: string }) {
    // orgId filter requires join through projects
    if (filter?.orgId) {
      const conditions = [eq(projects.orgId, filter.orgId)];
      if (filter.projectId) conditions.push(eq(tasks.projectId, filter.projectId));
      if (filter.status) conditions.push(eq(tasks.status, filter.status as typeof tasks.status.enumValues[number]));
      if (filter.priority) conditions.push(eq(tasks.priority, filter.priority as typeof tasks.priority.enumValues[number]));
      return this.db
        .select({
          id: tasks.id,
          projectId: tasks.projectId,
          title: tasks.title,
          description: tasks.description,
          status: tasks.status,
          priority: tasks.priority,
          workflowType: tasks.workflowType,
          acceptanceCriteria: tasks.acceptanceCriteria,
          assignedTo: tasks.assignedTo,
          groupId: tasks.groupId,
          agentPlugin: tasks.agentPlugin,
          runtimePlugin: tasks.runtimePlugin,
          workspacePlugin: tasks.workspacePlugin,
          startedAt: tasks.startedAt,
          completedAt: tasks.completedAt,
          createdAt: tasks.createdAt,
          updatedAt: tasks.updatedAt,
        })
        .from(tasks)
        .innerJoin(projects, eq(tasks.projectId, projects.id))
        .where(conditions.length === 1 ? conditions[0]! : and(...conditions));
    }

    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(tasks.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(tasks.status, filter.status as typeof tasks.status.enumValues[number]));
    }
    if (filter?.priority) {
      conditions.push(eq(tasks.priority, filter.priority as typeof tasks.priority.enumValues[number]));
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
        groupId: (data["groupId"] as string) ?? null,
        agentPlugin: (data["agentPlugin"] as string) ?? null,
        runtimePlugin: (data["runtimePlugin"] as string) ?? null,
        workspacePlugin: (data["workspacePlugin"] as string) ?? null,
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
    if ("groupId" in data) values["groupId"] = data["groupId"];
    if ("agentPlugin" in data) values["agentPlugin"] = data["agentPlugin"];
    if ("runtimePlugin" in data) values["runtimePlugin"] = data["runtimePlugin"];
    if ("workspacePlugin" in data) values["workspacePlugin"] = data["workspacePlugin"];
    if ("startedAt" in data) values["startedAt"] = data["startedAt"];
    if ("completedAt" in data) values["completedAt"] = data["completedAt"];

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

  // --- DependencyStoreRoutes ---

  async listAllEdges(projectId: string): Promise<{ taskId: string; dependsOnTaskId: string }[]> {
    const projectTasks = await this.db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.projectId, projectId));

    const taskIdList = projectTasks.map((t) => t.id);
    if (taskIdList.length === 0) return [];

    return this.db
      .select({ taskId: taskDependencies.taskId, dependsOnTaskId: taskDependencies.dependsOnTaskId })
      .from(taskDependencies)
      .where(inArray(taskDependencies.taskId, taskIdList));
  }

  async createDependency(taskId: string, dependsOnTaskId: string): Promise<{ id: number; taskId: string; dependsOnTaskId: string }> {
    const rows = await this.db
      .insert(taskDependencies)
      .values({ taskId, dependsOnTaskId })
      .returning();
    return rows[0]!;
  }

  async getDependencies(taskId: string): Promise<{ dependsOn: unknown[]; blockedBy: unknown[] }> {
    // dependsOn: tasks that this task depends on (this task is taskId in deps table)
    const dependsOnDeps = await this.db
      .select()
      .from(taskDependencies)
      .where(eq(taskDependencies.taskId, taskId));

    // blockedBy: tasks that depend on this task (this task is dependsOnTaskId in deps table)
    const blockedByDeps = await this.db
      .select()
      .from(taskDependencies)
      .where(eq(taskDependencies.dependsOnTaskId, taskId));

    // Batch-fetch full task objects instead of N+1 individual queries
    const dependsOnTaskIds = dependsOnDeps.map((d) => d.dependsOnTaskId);
    const blockedByTaskIds = blockedByDeps.map((d) => d.taskId);

    const dependsOn = dependsOnTaskIds.length > 0
      ? await this.db.select().from(tasks).where(inArray(tasks.id, dependsOnTaskIds))
      : [];

    const blockedBy = blockedByTaskIds.length > 0
      ? await this.db.select().from(tasks).where(inArray(tasks.id, blockedByTaskIds))
      : [];

    return { dependsOn, blockedBy };
  }

  async removeDependency(depId: number): Promise<boolean> {
    const rows = await this.db
      .delete(taskDependencies)
      .where(eq(taskDependencies.id, depId))
      .returning();
    return rows.length > 0;
  }

  // --- TaskStore (Scheduler) ---

  async listPendingTasks(): Promise<TaskRecord[]> {
    const pendingTasks = await this.db
      .select()
      .from(tasks)
      .where(eq(tasks.status, "open"));

    const pendingIds = pendingTasks.map((t) => t.id);

    const deps = pendingIds.length > 0
      ? await this.db
          .select()
          .from(taskDependencies)
          .where(inArray(taskDependencies.taskId, pendingIds))
      : [];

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
      groupId: t.groupId ?? null,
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
