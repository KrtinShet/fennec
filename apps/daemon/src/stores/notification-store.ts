import { eq, isNull, sql, desc } from "drizzle-orm";
import { notifications, type Database } from "@fennec/db";
import type { NotificationStoreRoutes, NotificationRow } from "../routes/notifications.js";

export class DrizzleNotificationStore implements NotificationStoreRoutes {
  constructor(private db: Database) {}

  async listNotifications(filter?: {
    unread?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<NotificationRow[]> {
    const limit = filter?.limit ?? 20;
    const offset = filter?.offset ?? 0;

    if (filter?.unread) {
      const rows = await this.db
        .select()
        .from(notifications)
        .where(isNull(notifications.readAt))
        .orderBy(desc(notifications.createdAt))
        .limit(limit)
        .offset(offset);
      return rows.map(toRow);
    }

    const rows = await this.db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);
    return rows.map(toRow);
  }

  async getUnreadCount(): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(notifications)
      .where(isNull(notifications.readAt));
    return Number(rows[0]!.count);
  }

  async markRead(id: number): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(eq(notifications.id, id));
  }

  async markAllRead(): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(isNull(notifications.readAt));
  }

  async createNotification(data: {
    type: string;
    title: string;
    body?: string;
    metadata?: Record<string, unknown>;
  }): Promise<NotificationRow> {
    const rows = await this.db
      .insert(notifications)
      .values({
        type: data.type,
        title: data.title,
        body: data.body ?? null,
        metadata: data.metadata ?? {},
      })
      .returning();
    return toRow(rows[0]!);
  }
}

function toRow(row: typeof notifications.$inferSelect): NotificationRow {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    metadata: row.metadata ?? {},
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
