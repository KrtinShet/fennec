import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  jsonb,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";

export const integrationStatusEnum = pgEnum("integration_status", [
  "active",
  "inactive",
  "error",
]);

export const integration = pgTable(
  "integration",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // e.g. 'slack', 'discord', 'webhook'
    name: text("name").notNull(),
    config: jsonb("config").notNull().default({}),
    status: integrationStatusEnum("status").notNull().default("inactive"),
    lastError: text("last_error"),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("integration_workspace_id_idx").on(table.workspaceId),
    index("integration_type_idx").on(table.type),
  ],
);

export const integrationNotification = pgTable(
  "integration_notification",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    integrationId: uuid("integration_id")
      .notNull()
      .references(() => integration.id, { onDelete: "cascade" }),
    event: text("event").notNull(), // e.g. 'thread_activity', 'task_completed'
    channel: text("channel"), // optional target channel
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("integration_notification_integration_id_idx").on(
      table.integrationId,
    ),
  ],
);
