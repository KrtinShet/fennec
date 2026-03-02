import { desc, eq, and, gte, lte, sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  varchar,
  timestamp,
  jsonb,
  integer,
  index,
} from "drizzle-orm/pg-core";
import type { AuditStore, AuditRecord, AuditLogFilter } from "../routes/audit.js";
import type { Database } from "@fennec/db";

/**
 * Audit logs table — defined here rather than in the shared schema
 * because audit logging is a daemon-specific concern.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id"),
    orgId: uuid("org_id"),
    email: varchar("email", { length: 255 }),
    role: varchar("role", { length: 50 }),
    action: varchar("action", { length: 20 }).notNull(),
    path: text("path").notNull(),
    resourceType: varchar("resource_type", { length: 100 }),
    resourceId: varchar("resource_id", { length: 255 }),
    requestBody: jsonb("request_body").$type<Record<string, unknown>>(),
    responseStatus: integer("response_status").notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    durationMs: integer("duration_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_org_id_idx").on(t.orgId),
    index("audit_logs_user_id_idx").on(t.userId),
    index("audit_logs_action_idx").on(t.action),
    index("audit_logs_resource_type_idx").on(t.resourceType),
    index("audit_logs_created_at_idx").on(t.createdAt),
  ],
);

export class DrizzleAuditStore implements AuditStore {
  constructor(private db: Database) {}

  async createAuditLog(
    data: Omit<AuditRecord, "id" | "createdAt">,
  ): Promise<void> {
    await this.db.insert(auditLogs).values({
      userId: data.userId ?? null,
      orgId: data.orgId ?? null,
      email: data.email ?? null,
      role: data.role ?? null,
      action: data.action,
      path: data.path,
      resourceType: data.resourceType ?? null,
      resourceId: data.resourceId ?? null,
      requestBody: data.requestBody ?? null,
      responseStatus: data.responseStatus,
      ipAddress: data.ipAddress ?? null,
      durationMs: data.durationMs ?? null,
    });
  }

  async listAuditLogs(
    filter: AuditLogFilter,
  ): Promise<{ items: AuditRecord[]; total: number }> {
    const conditions = [];

    if (filter.orgId) {
      conditions.push(eq(auditLogs.orgId, filter.orgId));
    }
    if (filter.userId) {
      conditions.push(eq(auditLogs.userId, filter.userId));
    }
    if (filter.action) {
      conditions.push(eq(auditLogs.action, filter.action));
    }
    if (filter.resourceType) {
      conditions.push(eq(auditLogs.resourceType, filter.resourceType));
    }
    if (filter.startDate) {
      conditions.push(gte(auditLogs.createdAt, new Date(filter.startDate)));
    }
    if (filter.endDate) {
      conditions.push(lte(auditLogs.createdAt, new Date(filter.endDate)));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const limit = filter.limit ?? 50;
    const offset = filter.offset ?? 0;

    const [rows, countResult] = await Promise.all([
      this.db
        .select()
        .from(auditLogs)
        .where(where)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(where),
    ]);

    return {
      items: rows.map(toRecord),
      total: countResult[0]?.count ?? 0,
    };
  }
}

function toRecord(row: typeof auditLogs.$inferSelect): AuditRecord {
  return {
    id: row.id,
    userId: row.userId,
    orgId: row.orgId,
    email: row.email,
    role: row.role,
    action: row.action,
    path: row.path,
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    requestBody: row.requestBody,
    responseStatus: row.responseStatus,
    ipAddress: row.ipAddress,
    durationMs: row.durationMs,
    createdAt: row.createdAt.toISOString(),
  };
}
