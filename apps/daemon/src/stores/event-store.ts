import { desc, eq, sql, and } from "drizzle-orm";
import { events, type Database } from "@fennec/db";
import type { EventStoreRoutes, EventRecord } from "../routes/event-api.js";

export class DrizzleEventStore implements EventStoreRoutes {
  constructor(private db: Database) {}

  async createEvent(data: {
    type: string;
    payload: Record<string, unknown>;
  }): Promise<EventRecord> {
    const rows = await this.db
      .insert(events)
      .values({
        type: data.type,
        payload: data.payload,
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async listEvents(filter?: {
    projectId?: string;
    type?: string;
    limit?: number;
    orgId?: string;
  }): Promise<EventRecord[]> {
    const limit = filter?.limit ?? 50;
    const conditions = [];

    if (filter?.type) {
      conditions.push(eq(events.type, filter.type));
    }
    if (filter?.projectId) {
      // projectId is stored inside the JSONB payload
      conditions.push(
        sql`${events.payload}->>'projectId' = ${filter.projectId}`,
      );
    }
    if (filter?.orgId) {
      // orgId filter: match events whose projectId payload references a project in the given org
      conditions.push(
        sql`${events.payload}->>'projectId' IN (SELECT id FROM projects WHERE org_id = ${filter.orgId})`,
      );
    }

    const query =
      conditions.length > 0
        ? this.db
            .select()
            .from(events)
            .where(and(...conditions))
            .orderBy(desc(events.timestamp))
            .limit(limit)
        : this.db
            .select()
            .from(events)
            .orderBy(desc(events.timestamp))
            .limit(limit);

    const rows = await query;
    return rows.map(toRecord);
  }
}

function toRecord(row: typeof events.$inferSelect): EventRecord {
  return {
    id: row.id,
    type: row.type,
    payload: (row.payload ?? {}) as Record<string, unknown>,
    timestamp: row.timestamp.toISOString(),
  };
}
