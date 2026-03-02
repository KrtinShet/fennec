import { eq, sql } from "drizzle-orm";
import { costEvents, agentSessions, type Database } from "@fennec/db";
import type { CostStoreRoutes, CostRecord, CostSummary } from "../routes/costs.js";

export class DrizzleCostStore implements CostStoreRoutes {
  constructor(private db: Database) {}

  async createCostEvent(data: {
    sessionId: string;
    inputTokens: number;
    outputTokens: number;
    cost: string;
    model: string;
  }): Promise<CostRecord> {
    const rows = await this.db
      .insert(costEvents)
      .values({
        sessionId: data.sessionId,
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        cost: data.cost,
        model: data.model,
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async listCostEvents(filter?: {
    sessionId?: string;
    projectId?: string;
    taskId?: string;
    orgId?: string;
  }): Promise<CostRecord[]> {
    // orgId filter: join cost_events -> agent_sessions -> tasks -> projects
    if (filter?.orgId) {
      const { tasks, projects } = await import("@fennec/db");
      const rows = await this.db
        .select({
          id: costEvents.id,
          sessionId: costEvents.sessionId,
          inputTokens: costEvents.inputTokens,
          outputTokens: costEvents.outputTokens,
          cost: costEvents.cost,
          model: costEvents.model,
          timestamp: costEvents.timestamp,
        })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
        .innerJoin(projects, eq(tasks.projectId, projects.id))
        .where(eq(projects.orgId, filter.orgId));
      return rows.map((r) => ({
        id: r.id,
        sessionId: r.sessionId,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        cost: r.cost,
        model: r.model,
        timestamp: r.timestamp.toISOString(),
      }));
    }

    // Join through agentSessions to filter by projectId or taskId
    if (filter?.projectId || filter?.taskId) {
      const conditions = [];
      if (filter.sessionId) {
        conditions.push(eq(costEvents.sessionId, filter.sessionId));
      }
      if (filter.taskId) {
        conditions.push(eq(agentSessions.taskId, filter.taskId));
      }

      const rows = await this.db
        .select({
          id: costEvents.id,
          sessionId: costEvents.sessionId,
          inputTokens: costEvents.inputTokens,
          outputTokens: costEvents.outputTokens,
          cost: costEvents.cost,
          model: costEvents.model,
          timestamp: costEvents.timestamp,
          taskId: agentSessions.taskId,
        })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .where(
          conditions.length === 1
            ? conditions[0]!
            : sql`${conditions.map((c, i) => (i === 0 ? c : sql` AND ${c}`)).reduce((a, b) => sql`${a}${b}`)}`,
        );

      // If projectId filter, do a further join — but since cost_events -> agent_sessions -> tasks -> projects,
      // we keep it simple: filter projectId via tasks join
      if (filter.projectId) {
        const { tasks } = await import("@fennec/db");
        const projRows = await this.db
          .select({
            id: costEvents.id,
            sessionId: costEvents.sessionId,
            inputTokens: costEvents.inputTokens,
            outputTokens: costEvents.outputTokens,
            cost: costEvents.cost,
            model: costEvents.model,
            timestamp: costEvents.timestamp,
          })
          .from(costEvents)
          .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
          .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
          .where(eq(tasks.projectId, filter.projectId));

        return projRows.map((r) => ({
          id: r.id,
          sessionId: r.sessionId,
          inputTokens: r.inputTokens,
          outputTokens: r.outputTokens,
          cost: r.cost,
          model: r.model,
          timestamp: r.timestamp.toISOString(),
        }));
      }

      return rows.map((r) => ({
        id: r.id,
        sessionId: r.sessionId,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
        cost: r.cost,
        model: r.model,
        timestamp: r.timestamp.toISOString(),
      }));
    }

    // Simple filter by sessionId or list all
    if (filter?.sessionId) {
      const rows = await this.db
        .select()
        .from(costEvents)
        .where(eq(costEvents.sessionId, filter.sessionId));
      return rows.map(toRecord);
    }

    const rows = await this.db.select().from(costEvents);
    return rows.map(toRecord);
  }

  async getSummary(filter?: { projectId?: string }): Promise<CostSummary> {
    if (filter?.projectId) {
      const { tasks } = await import("@fennec/db");
      const rows = await this.db
        .select({
          totalCost: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')`,
          totalInputTokens: sql<number>`COALESCE(SUM(${costEvents.inputTokens}), 0)`,
          totalOutputTokens: sql<number>`COALESCE(SUM(${costEvents.outputTokens}), 0)`,
          eventCount: sql<number>`COUNT(*)`,
        })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
        .where(eq(tasks.projectId, filter.projectId));

      const row = rows[0]!;
      return {
        totalCost: row.totalCost,
        totalInputTokens: Number(row.totalInputTokens),
        totalOutputTokens: Number(row.totalOutputTokens),
        eventCount: Number(row.eventCount),
      };
    }

    const rows = await this.db
      .select({
        totalCost: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')`,
        totalInputTokens: sql<number>`COALESCE(SUM(${costEvents.inputTokens}), 0)`,
        totalOutputTokens: sql<number>`COALESCE(SUM(${costEvents.outputTokens}), 0)`,
        eventCount: sql<number>`COUNT(*)`,
      })
      .from(costEvents);

    const row = rows[0]!;
    return {
      totalCost: row.totalCost,
      totalInputTokens: Number(row.totalInputTokens),
      totalOutputTokens: Number(row.totalOutputTokens),
      eventCount: Number(row.eventCount),
    };
  }

  async getTaskBreakdown(projectId?: string): Promise<
    Array<{ taskId: string; taskTitle: string; totalCost: string; eventCount: number }>
  > {
    const { tasks } = await import("@fennec/db");

    const query = this.db
      .select({
        taskId: agentSessions.taskId,
        taskTitle: tasks.title,
        totalCost: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')`,
        eventCount: sql<number>`COUNT(*)`,
      })
      .from(costEvents)
      .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
      .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
      .groupBy(agentSessions.taskId, tasks.title);

    if (projectId) {
      const rows = await query.where(eq(tasks.projectId, projectId));
      return rows.map((r) => ({
        taskId: r.taskId,
        taskTitle: r.taskTitle,
        totalCost: r.totalCost,
        eventCount: Number(r.eventCount),
      }));
    }

    const rows = await query;
    return rows.map((r) => ({
      taskId: r.taskId,
      taskTitle: r.taskTitle,
      totalCost: r.totalCost,
      eventCount: Number(r.eventCount),
    }));
  }
}

function toRecord(row: typeof costEvents.$inferSelect): CostRecord {
  return {
    id: row.id,
    sessionId: row.sessionId,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    cost: row.cost,
    model: row.model,
    timestamp: row.timestamp.toISOString(),
  };
}
