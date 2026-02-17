import {
  pgTable,
  text,
  timestamp,
  uuid,
  numeric,
  integer,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { project } from "./project";
import { task } from "./task";
import { thread } from "./thread";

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
    threadId: uuid("thread_id").references(() => thread.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(),
    model: text("model"),
    inputTokens: integer("input_tokens").default(0),
    outputTokens: integer("output_tokens").default(0),
    amountUsd: numeric("amount_usd", { precision: 10, scale: 2 }).notNull(),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("cost_event_workspace_id_idx").on(table.workspaceId),
    index("cost_event_project_id_idx").on(table.projectId),
    index("cost_event_task_id_idx").on(table.taskId),
    index("cost_event_thread_id_idx").on(table.threadId),
    index("cost_event_workspace_created_idx").on(
      table.workspaceId,
      table.createdAt,
    ),
  ],
);
