import { eq, isNotNull, sql } from "drizzle-orm";
import { taskGroups, tasks, costEvents, agentSessions, type Database } from "@fennec/db";
import type { PRStoreRoutes } from "../routes/prs.js";

export class DrizzlePRStore implements PRStoreRoutes {
  constructor(private db: Database) {}

  async listPRs(filter?: { projectId?: string }) {
    const baseConditions = [isNotNull(taskGroups.prUrl)];
    if (filter?.projectId) {
      baseConditions.push(eq(taskGroups.projectId, filter.projectId));
    }

    const whereClause = sql.join(baseConditions, sql` AND `);

    const rows = await this.db
      .select({
        groupId: taskGroups.id,
        groupTitle: taskGroups.title,
        projectId: taskGroups.projectId,
        prUrl: taskGroups.prUrl,
        createdAt: taskGroups.createdAt,
      })
      .from(taskGroups)
      .where(whereClause);

    const result = [];
    for (const row of rows) {
      const groupTasks = await this.db
        .select({
          id: tasks.id,
          status: tasks.status,
        })
        .from(tasks)
        .where(eq(tasks.groupId, row.groupId));

      // Aggregate cost from cost_events via agent_sessions for these tasks
      const taskIds = groupTasks.map((t) => t.id);
      let totalCost = "0.000000";
      if (taskIds.length > 0) {
        const costRows = await this.db
          .select({
            total: sql<string>`COALESCE(SUM(${costEvents.cost}), 0)`,
          })
          .from(costEvents)
          .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
          .where(sql`${agentSessions.taskId} = ANY(${taskIds})`);
        totalCost = costRows[0]?.total ?? "0.000000";
      }

      result.push({
        groupId: row.groupId,
        groupTitle: row.groupTitle,
        projectId: row.projectId,
        prUrl: row.prUrl!,
        taskCount: groupTasks.length,
        completedTasks: groupTasks.filter((t) => t.status === "done" || t.status === "closed").length,
        failedTasks: groupTasks.filter((t) => t.status === "closed").length,
        totalCost,
        createdAt: row.createdAt.toISOString(),
      });
    }

    return result;
  }

  async getPRDetail(groupId: string) {
    const rows = await this.db
      .select({
        groupId: taskGroups.id,
        groupTitle: taskGroups.title,
        projectId: taskGroups.projectId,
        prUrl: taskGroups.prUrl,
        createdAt: taskGroups.createdAt,
      })
      .from(taskGroups)
      .where(eq(taskGroups.id, groupId));

    const row = rows[0];
    if (!row || !row.prUrl) return null;

    const groupTasks = await this.db
      .select({
        id: tasks.id,
        title: tasks.title,
        status: tasks.status,
        priority: tasks.priority,
      })
      .from(tasks)
      .where(eq(tasks.groupId, groupId));

    const taskIds = groupTasks.map((t) => t.id);
    let totalCost = "0.000000";
    if (taskIds.length > 0) {
      const costRows = await this.db
        .select({
          total: sql<string>`COALESCE(SUM(${costEvents.cost}), 0)`,
        })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .where(sql`${agentSessions.taskId} = ANY(${taskIds})`);
      totalCost = costRows[0]?.total ?? "0.000000";
    }

    return {
      groupId: row.groupId,
      groupTitle: row.groupTitle,
      projectId: row.projectId,
      prUrl: row.prUrl,
      taskCount: groupTasks.length,
      completedTasks: groupTasks.filter((t) => t.status === "done" || t.status === "closed").length,
      failedTasks: groupTasks.filter((t) => t.status === "closed").length,
      totalCost,
      createdAt: row.createdAt.toISOString(),
      tasks: groupTasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
      })),
    };
  }
}
