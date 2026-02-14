import {
  pgTable,
  text,
  timestamp,
  uuid,
  real,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { project } from "./project";
import { task } from "./task";

export const costEvent = pgTable(
  "cost_event",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").references(() => task.id, {
      onDelete: "set null",
    }),
    threadId: uuid("thread_id"),
    type: text("type").notNull(),
    amountUsd: real("amount_usd").notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("cost_event_workspace_id_idx").on(table.workspaceId),
    index("cost_event_project_id_idx").on(table.projectId),
    index("cost_event_task_id_idx").on(table.taskId),
  ],
);
