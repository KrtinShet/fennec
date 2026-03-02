import { eq, sql, and, gte, desc, isNull } from "drizzle-orm";
import {
  tasks,
  agentSessions,
  costEvents,
  events,
  executionStageTimings,
  type Database,
} from "@fennec/db";

// --- Return Types ---

export interface DashboardMetrics {
  tasksByStatus: Record<string, number>;
  tasksByPriority: Record<string, number>;
  totalTasks: number;
  completionRate: number;
  avgCycleTimeMs: number | null;
  medianCycleTimeMs: number | null;
  activeAgentCount: number;
  totalSessionsToday: number;
  avgSessionDurationMs: number | null;
  totalCostToday: string;
  totalCostThisWeek: string;
  pendingTaskCount: number;
  blockedTaskCount: number;
  tasksCompletedLast7Days: number;
  tasksCreatedLast7Days: number;
}

export interface AgentWorkloadEntry {
  agentPlugin: string;
  activeSessions: number;
  totalSessionsToday: number;
  avgDurationMs: number | null;
  totalCost: string;
  currentTasks: Array<{
    taskId: string;
    taskTitle: string;
    stage: string;
    startedAt: string;
    durationSoFar: number;
  }>;
}

export interface TaskTimelineResult {
  taskId: string;
  taskTitle: string;
  status: string;
  totalDurationMs: number;
  stages: Array<{
    attempt: number;
    stage: string;
    enteredAt: string;
    exitedAt: string | null;
    durationMs: number | null;
  }>;
}

export interface CycleTimeStats {
  buckets: Array<{ label: string; count: number }>;
  p50Ms: number | null;
  p75Ms: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  dailyAvg: Array<{ date: string; avgCycleTimeMs: number; taskCount: number }>;
}

export interface VelocityTrendPoint {
  date: string;
  created: number;
  completed: number;
  failed: number;
}

export interface CostTimeseriesPoint {
  timestamp: string;
  cost: string;
  inputTokens: number;
  outputTokens: number;
}

export interface DelegationEvent {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface ObservabilityStoreInterface {
  getDashboardMetrics(projectId?: string): Promise<DashboardMetrics>;
  getAgentWorkload(): Promise<AgentWorkloadEntry[]>;
  getTaskTimeline(taskId: string): Promise<TaskTimelineResult | null>;
  getCycleTimeStats(projectId?: string, days?: number): Promise<CycleTimeStats>;
  getVelocityTrend(projectId?: string, days?: number): Promise<VelocityTrendPoint[]>;
  getCostTimeseries(projectId?: string, period?: string, days?: number): Promise<CostTimeseriesPoint[]>;
  getDelegations(projectId?: string, limit?: number): Promise<DelegationEvent[]>;
  recordStageEntry(taskId: string, attempt: number, stage: string, enteredAt: Date): Promise<void>;
  completeStageExit(taskId: string, attempt: number, stage: string, exitedAt: Date): Promise<void>;
  closeOpenStages(): Promise<void>;
}

export class DrizzleObservabilityStore implements ObservabilityStoreInterface {
  constructor(private db: Database) {}

  async getDashboardMetrics(projectId?: string): Promise<DashboardMetrics> {
    const projectFilter = projectId ? eq(tasks.projectId, projectId) : undefined;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sevenDaysAgo = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Task counts by status
    const statusRows = await this.db
      .select({
        status: tasks.status,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(projectFilter)
      .groupBy(tasks.status);

    const tasksByStatus: Record<string, number> = {};
    let totalTasks = 0;
    let doneCount = 0;
    let pendingTaskCount = 0;
    for (const row of statusRows) {
      tasksByStatus[row.status] = row.count;
      totalTasks += row.count;
      if (row.status === "done") doneCount = row.count;
      if (row.status === "open") pendingTaskCount = row.count;
    }

    // Task counts by priority
    const priorityRows = await this.db
      .select({
        priority: tasks.priority,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(projectFilter)
      .groupBy(tasks.priority);

    const tasksByPriority: Record<string, number> = {};
    for (const row of priorityRows) {
      tasksByPriority[row.priority] = row.count;
    }

    // Cycle time stats (avg + median) for completed tasks
    const cycleConditions = [
      sql`${tasks.status} = 'done'`,
      sql`${tasks.startedAt} IS NOT NULL`,
      sql`${tasks.completedAt} IS NOT NULL`,
    ];
    if (projectId) cycleConditions.push(eq(tasks.projectId, projectId));

    const cycleRows = await this.db
      .select({
        avgMs: sql<number | null>`AVG(EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
        medianMs: sql<number | null>`percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
      })
      .from(tasks)
      .where(and(...cycleConditions));

    const cycleRow = cycleRows[0];
    const avgCycleTimeMs = cycleRow?.avgMs != null ? Math.round(cycleRow.avgMs) : null;
    const medianCycleTimeMs = cycleRow?.medianMs != null ? Math.round(cycleRow.medianMs) : null;

    // Agent session stats
    const activeAgentRows = await this.db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(agentSessions)
      .where(eq(agentSessions.status, "active"));
    const activeAgentCount = activeAgentRows[0]?.count ?? 0;

    const sessionsTodayRows = await this.db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(agentSessions)
      .where(gte(agentSessions.startedAt, todayStart));
    const totalSessionsToday = sessionsTodayRows[0]?.count ?? 0;

    // Avg session duration for completed sessions
    const avgDurRows = await this.db
      .select({
        avgMs: sql<number | null>`AVG(EXTRACT(EPOCH FROM (${agentSessions.endedAt} - ${agentSessions.startedAt})) * 1000)`,
      })
      .from(agentSessions)
      .where(sql`${agentSessions.endedAt} IS NOT NULL`);
    const avgSessionDurationMs = avgDurRows[0]?.avgMs != null ? Math.round(avgDurRows[0].avgMs) : null;

    // Cost today and this week
    const costTodayRows = await this.db
      .select({ total: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')` })
      .from(costEvents)
      .where(gte(costEvents.timestamp, todayStart));
    const totalCostToday = costTodayRows[0]?.total ?? "0";

    const costWeekRows = await this.db
      .select({ total: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')` })
      .from(costEvents)
      .where(gte(costEvents.timestamp, sevenDaysAgo));
    const totalCostThisWeek = costWeekRows[0]?.total ?? "0";

    // Tasks completed/created in last 7 days
    const completedLast7Rows = await this.db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(tasks)
      .where(
        and(
          eq(tasks.status, "done"),
          gte(tasks.completedAt, sevenDaysAgo),
          ...(projectId ? [eq(tasks.projectId, projectId)] : []),
        ),
      );
    const tasksCompletedLast7Days = completedLast7Rows[0]?.count ?? 0;

    const createdLast7Rows = await this.db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(tasks)
      .where(
        and(
          gte(tasks.createdAt, sevenDaysAgo),
          ...(projectId ? [eq(tasks.projectId, projectId)] : []),
        ),
      );
    const tasksCreatedLast7Days = createdLast7Rows[0]?.count ?? 0;

    return {
      tasksByStatus,
      tasksByPriority,
      totalTasks,
      completionRate: totalTasks > 0 ? doneCount / totalTasks : 0,
      avgCycleTimeMs,
      medianCycleTimeMs,
      activeAgentCount,
      totalSessionsToday,
      avgSessionDurationMs,
      totalCostToday,
      totalCostThisWeek,
      pendingTaskCount,
      blockedTaskCount: 0, // TODO: requires traversing task_dependencies graph
      tasksCompletedLast7Days,
      tasksCreatedLast7Days,
    };
  }

  async getAgentWorkload(): Promise<AgentWorkloadEntry[]> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

    // Get all distinct agent plugins with aggregate stats
    const pluginRows = await this.db
      .select({
        agentPlugin: agentSessions.agentPlugin,
        activeSessions: sql<number>`COUNT(*) FILTER (WHERE ${agentSessions.status} = 'active')::int`,
        totalSessionsToday: sql<number>`COUNT(*) FILTER (WHERE ${agentSessions.startedAt} >= ${todayStart})::int`,
        avgDurationMs: sql<number | null>`AVG(EXTRACT(EPOCH FROM (${agentSessions.endedAt} - ${agentSessions.startedAt})) * 1000) FILTER (WHERE ${agentSessions.endedAt} IS NOT NULL)`,
      })
      .from(agentSessions)
      .groupBy(agentSessions.agentPlugin);

    const result: AgentWorkloadEntry[] = [];

    for (const row of pluginRows) {
      // Get cost for this agent plugin
      const costRows = await this.db
        .select({ total: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')` })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .where(eq(agentSessions.agentPlugin, row.agentPlugin));

      // Get currently active tasks for this agent plugin
      const activeTaskRows = await this.db
        .select({
          taskId: agentSessions.taskId,
          taskTitle: tasks.title,
          startedAt: agentSessions.startedAt,
        })
        .from(agentSessions)
        .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
        .where(
          and(
            eq(agentSessions.agentPlugin, row.agentPlugin),
            eq(agentSessions.status, "active"),
          ),
        );

      // Get latest stage for each active task
      const currentTasks: AgentWorkloadEntry["currentTasks"] = [];
      for (const t of activeTaskRows) {
        const stageRows = await this.db
          .select({ stage: executionStageTimings.stage })
          .from(executionStageTimings)
          .where(
            and(
              eq(executionStageTimings.taskId, t.taskId),
              isNull(executionStageTimings.exitedAt),
            ),
          )
          .orderBy(desc(executionStageTimings.enteredAt))
          .limit(1);

        currentTasks.push({
          taskId: t.taskId,
          taskTitle: t.taskTitle,
          stage: stageRows[0]?.stage ?? "unknown",
          startedAt: t.startedAt.toISOString(),
          durationSoFar: now.getTime() - t.startedAt.getTime(),
        });
      }

      result.push({
        agentPlugin: row.agentPlugin,
        activeSessions: row.activeSessions,
        totalSessionsToday: row.totalSessionsToday,
        avgDurationMs: row.avgDurationMs != null ? Math.round(row.avgDurationMs) : null,
        totalCost: costRows[0]?.total ?? "0",
        currentTasks,
      });
    }

    return result;
  }

  async getTaskTimeline(taskId: string): Promise<TaskTimelineResult | null> {
    // Get the task
    const taskRows = await this.db
      .select({ id: tasks.id, title: tasks.title, status: tasks.status })
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);

    const task = taskRows[0];
    if (!task) return null;

    // Get stage timings
    const stageRows = await this.db
      .select()
      .from(executionStageTimings)
      .where(eq(executionStageTimings.taskId, taskId))
      .orderBy(executionStageTimings.enteredAt);

    let totalDurationMs = 0;
    const stages = stageRows.map((s) => {
      if (s.durationMs != null) totalDurationMs += s.durationMs;
      return {
        attempt: s.attempt,
        stage: s.stage,
        enteredAt: s.enteredAt.toISOString(),
        exitedAt: s.exitedAt?.toISOString() ?? null,
        durationMs: s.durationMs,
      };
    });

    return {
      taskId: task.id,
      taskTitle: task.title,
      status: task.status,
      totalDurationMs,
      stages,
    };
  }

  async getCycleTimeStats(projectId?: string, days = 30): Promise<CycleTimeStats> {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const conditions = [
      sql`${tasks.status} = 'done'`,
      sql`${tasks.startedAt} IS NOT NULL`,
      sql`${tasks.completedAt} IS NOT NULL`,
      gte(tasks.completedAt, cutoff),
    ];
    if (projectId) conditions.push(eq(tasks.projectId, projectId));

    const whereClause = and(...conditions);

    // Bucket distribution
    const bucketRows = await this.db
      .select({
        bucket: sql<string>`
          CASE
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 60000 THEN '< 1 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 300000 THEN '1-5 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 900000 THEN '5-15 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 3600000 THEN '15-60 min'
            ELSE '> 1 hour'
          END`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(whereClause)
      .groupBy(
        sql`CASE
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 60000 THEN '< 1 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 300000 THEN '1-5 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 900000 THEN '5-15 min'
            WHEN EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000 < 3600000 THEN '15-60 min'
            ELSE '> 1 hour'
          END`,
      );

    // Ensure all buckets appear in order
    const bucketOrder = ["< 1 min", "1-5 min", "5-15 min", "15-60 min", "> 1 hour"];
    const bucketMap = new Map(bucketRows.map((r) => [r.bucket, r.count]));
    const buckets = bucketOrder.map((label) => ({ label, count: bucketMap.get(label) ?? 0 }));

    // Percentiles
    const percentileRows = await this.db
      .select({
        p50: sql<number | null>`percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
        p75: sql<number | null>`percentile_cont(0.75) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
        p90: sql<number | null>`percentile_cont(0.9) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
        p95: sql<number | null>`percentile_cont(0.95) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
      })
      .from(tasks)
      .where(whereClause);

    const pRow = percentileRows[0];

    // Daily averages
    const dailyRows = await this.db
      .select({
        date: sql<string>`date_trunc('day', ${tasks.completedAt})::date::text`,
        avgCycleTimeMs: sql<number>`AVG(EXTRACT(EPOCH FROM (${tasks.completedAt} - ${tasks.startedAt})) * 1000)`,
        taskCount: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(whereClause)
      .groupBy(sql`date_trunc('day', ${tasks.completedAt})`)
      .orderBy(sql`date_trunc('day', ${tasks.completedAt})`);

    return {
      buckets,
      p50Ms: pRow?.p50 != null ? Math.round(pRow.p50) : null,
      p75Ms: pRow?.p75 != null ? Math.round(pRow.p75) : null,
      p90Ms: pRow?.p90 != null ? Math.round(pRow.p90) : null,
      p95Ms: pRow?.p95 != null ? Math.round(pRow.p95) : null,
      dailyAvg: dailyRows.map((r) => ({
        date: r.date,
        avgCycleTimeMs: Math.round(r.avgCycleTimeMs),
        taskCount: r.taskCount,
      })),
    };
  }

  async getVelocityTrend(projectId?: string, days = 14): Promise<VelocityTrendPoint[]> {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const projectCondition = projectId ? eq(tasks.projectId, projectId) : undefined;

    // Tasks created per day
    const createdRows = await this.db
      .select({
        date: sql<string>`date_trunc('day', ${tasks.createdAt})::date::text`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(and(gte(tasks.createdAt, cutoff), projectCondition))
      .groupBy(sql`date_trunc('day', ${tasks.createdAt})`);

    // Tasks completed per day
    const completedRows = await this.db
      .select({
        date: sql<string>`date_trunc('day', ${tasks.completedAt})::date::text`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.status, "done"),
          sql`${tasks.completedAt} IS NOT NULL`,
          gte(tasks.completedAt, cutoff),
          projectCondition,
        ),
      )
      .groupBy(sql`date_trunc('day', ${tasks.completedAt})`);

    // Tasks that ended as "closed" (approximation for failed) per day
    const failedRows = await this.db
      .select({
        date: sql<string>`date_trunc('day', ${tasks.completedAt})::date::text`,
        count: sql<number>`COUNT(*)::int`,
      })
      .from(tasks)
      .where(
        and(
          eq(tasks.status, "closed"),
          sql`${tasks.completedAt} IS NOT NULL`,
          gte(tasks.completedAt, cutoff),
          projectCondition,
        ),
      )
      .groupBy(sql`date_trunc('day', ${tasks.completedAt})`);

    // Merge into a unified timeline
    const dateMap = new Map<string, VelocityTrendPoint>();

    for (const r of createdRows) {
      const existing = dateMap.get(r.date);
      if (existing) {
        existing.created = r.count;
      } else {
        dateMap.set(r.date, { date: r.date, created: r.count, completed: 0, failed: 0 });
      }
    }
    for (const r of completedRows) {
      const existing = dateMap.get(r.date);
      if (existing) {
        existing.completed = r.count;
      } else {
        dateMap.set(r.date, { date: r.date, created: 0, completed: r.count, failed: 0 });
      }
    }
    for (const r of failedRows) {
      const existing = dateMap.get(r.date);
      if (existing) {
        existing.failed = r.count;
      } else {
        dateMap.set(r.date, { date: r.date, created: 0, completed: 0, failed: r.count });
      }
    }

    // Sort by date ascending
    return [...dateMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  async getCostTimeseries(projectId?: string, period = "day", days = 30): Promise<CostTimeseriesPoint[]> {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    if (projectId) {
      const rows = await this.db
        .select({
          timestamp: sql<string>`date_trunc(${period}, ${costEvents.timestamp})::text`,
          cost: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')`,
          inputTokens: sql<number>`COALESCE(SUM(${costEvents.inputTokens}), 0)::int`,
          outputTokens: sql<number>`COALESCE(SUM(${costEvents.outputTokens}), 0)::int`,
        })
        .from(costEvents)
        .innerJoin(agentSessions, eq(costEvents.sessionId, agentSessions.id))
        .innerJoin(tasks, eq(agentSessions.taskId, tasks.id))
        .where(and(eq(tasks.projectId, projectId), gte(costEvents.timestamp, cutoff)))
        .groupBy(sql`date_trunc(${period}, ${costEvents.timestamp})`)
        .orderBy(sql`date_trunc(${period}, ${costEvents.timestamp})`);

      return rows.map((r) => ({
        timestamp: r.timestamp,
        cost: r.cost,
        inputTokens: r.inputTokens,
        outputTokens: r.outputTokens,
      }));
    }

    const rows = await this.db
      .select({
        timestamp: sql<string>`date_trunc(${period}, ${costEvents.timestamp})::text`,
        cost: sql<string>`COALESCE(SUM(${costEvents.cost}), '0')`,
        inputTokens: sql<number>`COALESCE(SUM(${costEvents.inputTokens}), 0)::int`,
        outputTokens: sql<number>`COALESCE(SUM(${costEvents.outputTokens}), 0)::int`,
      })
      .from(costEvents)
      .where(gte(costEvents.timestamp, cutoff))
      .groupBy(sql`date_trunc(${period}, ${costEvents.timestamp})`)
      .orderBy(sql`date_trunc(${period}, ${costEvents.timestamp})`);

    return rows.map((r) => ({
      timestamp: r.timestamp,
      cost: r.cost,
      inputTokens: r.inputTokens,
      outputTokens: r.outputTokens,
    }));
  }

  async getDelegations(projectId?: string, limit = 50): Promise<DelegationEvent[]> {
    const conditions = [
      sql`${events.type} IN ('task.assigned', 'task.status_changed')`,
    ];

    if (projectId) {
      // Filter by projectId in payload (events store it as payload.projectId)
      conditions.push(sql`${events.payload}->>'projectId' = ${projectId}`);
    }

    const rows = await this.db
      .select()
      .from(events)
      .where(and(...conditions))
      .orderBy(desc(events.timestamp))
      .limit(limit);

    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      payload: (r.payload ?? {}) as Record<string, unknown>,
      timestamp: r.timestamp.toISOString(),
    }));
  }

  async recordStageEntry(taskId: string, attempt: number, stage: string, enteredAt: Date): Promise<void> {
    await this.db.insert(executionStageTimings).values({
      taskId,
      attempt,
      stage,
      enteredAt,
    });
  }

  async completeStageExit(taskId: string, attempt: number, stage: string, exitedAt: Date): Promise<void> {
    // Convert Date to ISO string for the SQL expression — postgres.js can't
    // serialize a Date object in raw sql`` template literals.
    const exitedAtIso = exitedAt.toISOString();
    await this.db
      .update(executionStageTimings)
      .set({
        exitedAt,
        durationMs: sql<number>`EXTRACT(EPOCH FROM (${exitedAtIso}::timestamptz - ${executionStageTimings.enteredAt})) * 1000`,
      })
      .where(
        and(
          eq(executionStageTimings.taskId, taskId),
          eq(executionStageTimings.attempt, attempt),
          eq(executionStageTimings.stage, stage),
          isNull(executionStageTimings.exitedAt),
        ),
      );
  }

  async closeOpenStages(): Promise<void> {
    // Close any stages left open from a previous daemon run
    await this.db
      .update(executionStageTimings)
      .set({
        exitedAt: sql`NOW()`,
        durationMs: sql<number>`EXTRACT(EPOCH FROM (NOW() - ${executionStageTimings.enteredAt})) * 1000`,
      })
      .where(isNull(executionStageTimings.exitedAt));
  }
}
