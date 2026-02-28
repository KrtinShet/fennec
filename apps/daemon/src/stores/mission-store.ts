import { eq, and, desc, asc } from "drizzle-orm";
import {
  missions,
  missionMilestones,
  missionEvents,
  type Database,
  type Mission,
  type MissionMilestone,
  type MissionEvent,
} from "@fennec/db";

export class DrizzleMissionStore {
  constructor(private db: Database) {}

  // ── Mission CRUD ──────────────────────────────────────

  async create(data: {
    projectId: string;
    title: string;
    intent: string;
    strategy: string;
    groupId?: string;
    config?: Record<string, unknown>;
  }): Promise<Mission> {
    const rows = await this.db
      .insert(missions)
      .values({
        projectId: data.projectId,
        title: data.title,
        intent: data.intent,
        strategy: data.strategy,
        groupId: data.groupId ?? null,
        config: (data.config ?? {}) as typeof missions.$inferInsert.config,
        status: "approved",
        progress: {
          totalTasks: 0,
          completedTasks: 0,
          failedTasks: 0,
          currentMilestone: 0,
          originalTasks: 0,
          followUpTasks: 0,
        },
      })
      .returning();
    return rows[0]!;
  }

  async get(id: string): Promise<Mission | null> {
    const rows = await this.db
      .select()
      .from(missions)
      .where(eq(missions.id, id));
    return rows[0] ?? null;
  }

  async list(filter?: { projectId?: string; status?: string }): Promise<Mission[]> {
    const conditions = [];
    if (filter?.projectId) {
      conditions.push(eq(missions.projectId, filter.projectId));
    }
    if (filter?.status) {
      conditions.push(eq(missions.status, filter.status as typeof missions.status.enumValues[number]));
    }

    if (conditions.length === 0) {
      return this.db.select().from(missions).orderBy(desc(missions.createdAt));
    }

    return this.db
      .select()
      .from(missions)
      .where(conditions.length === 1 ? conditions[0]! : and(...conditions))
      .orderBy(desc(missions.createdAt));
  }

  async update(
    id: string,
    data: Partial<{
      status: string;
      progress: Record<string, unknown>;
      startedAt: Date;
      completedAt: Date;
    }>,
  ): Promise<Mission> {
    const values: Record<string, unknown> = { updatedAt: new Date() };

    if ("status" in data) values["status"] = data.status;
    if ("progress" in data) values["progress"] = data.progress;
    if ("startedAt" in data) values["startedAt"] = data.startedAt;
    if ("completedAt" in data) values["completedAt"] = data.completedAt;

    const rows = await this.db
      .update(missions)
      .set(values)
      .where(eq(missions.id, id))
      .returning();
    return rows[0]!;
  }

  // ── Milestones ────────────────────────────────────────

  async addMilestone(data: {
    missionId: string;
    index: number;
    title: string;
    taskIds: string[];
  }): Promise<MissionMilestone> {
    const rows = await this.db
      .insert(missionMilestones)
      .values({
        missionId: data.missionId,
        index: data.index,
        title: data.title,
        taskIds: data.taskIds,
        status: "pending",
      })
      .returning();
    return rows[0]!;
  }

  async getMilestones(missionId: string): Promise<MissionMilestone[]> {
    return this.db
      .select()
      .from(missionMilestones)
      .where(eq(missionMilestones.missionId, missionId))
      .orderBy(asc(missionMilestones.index));
  }

  async updateMilestone(
    id: string,
    data: Partial<{
      status: string;
      validationResult: Record<string, unknown>;
      startedAt: Date;
      completedAt: Date;
    }>,
  ): Promise<MissionMilestone> {
    const values: Record<string, unknown> = {};

    if ("status" in data) values["status"] = data.status;
    if ("validationResult" in data) values["validationResult"] = data.validationResult;
    if ("startedAt" in data) values["startedAt"] = data.startedAt;
    if ("completedAt" in data) values["completedAt"] = data.completedAt;

    const rows = await this.db
      .update(missionMilestones)
      .set(values)
      .where(eq(missionMilestones.id, id))
      .returning();
    return rows[0]!;
  }

  // ── Events ────────────────────────────────────────────

  async addEvent(data: {
    missionId: string;
    type: string;
    payload?: Record<string, unknown>;
  }): Promise<MissionEvent> {
    const rows = await this.db
      .insert(missionEvents)
      .values({
        missionId: data.missionId,
        type: data.type as typeof missionEvents.type.enumValues[number],
        payload: data.payload ?? {},
      })
      .returning();
    return rows[0]!;
  }

  async getEvents(missionId: string, limit?: number): Promise<MissionEvent[]> {
    const effectiveLimit = limit ?? 100;
    return this.db
      .select()
      .from(missionEvents)
      .where(eq(missionEvents.missionId, missionId))
      .orderBy(desc(missionEvents.createdAt))
      .limit(effectiveLimit);
  }

  // ── Aggregated fetch ──────────────────────────────────

  async getWithDetails(
    id: string,
  ): Promise<{ mission: Mission; milestones: MissionMilestone[]; events: MissionEvent[] } | null> {
    const mission = await this.get(id);
    if (!mission) return null;

    const [milestones, events] = await Promise.all([
      this.getMilestones(id),
      this.getEvents(id),
    ]);

    return { mission, milestones, events };
  }
}
