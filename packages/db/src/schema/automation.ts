import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
  index,
  boolean,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";

export const automationTriggerTypeEnum = pgEnum("automation_trigger_type", [
  "cron",
  "pr_event",
  "github_mention",
  "manual",
]);

export const automationActionTypeEnum = pgEnum("automation_action_type", [
  "create_thread",
  "run_task",
  "send_notification",
]);

export const automation = pgTable(
  "automation",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    triggerType: automationTriggerTypeEnum("trigger_type").notNull(),
    triggerConfig: jsonb("trigger_config").notNull().default({}),
    actionType: automationActionTypeEnum("action_type").notNull(),
    actionConfig: jsonb("action_config").notNull().default({}),
    enabled: boolean("enabled").notNull().default(false),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("automation_workspace_id_idx").on(table.workspaceId),
    index("automation_enabled_next_run_idx").on(table.enabled, table.nextRunAt),
  ],
);
