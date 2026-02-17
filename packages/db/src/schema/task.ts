import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  numeric,
  jsonb,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { thread } from "./thread";
import { project } from "./project";
import { sprint } from "./sprint";

export const taskStatusEnum = pgEnum("task_status", [
  "pending",
  "queued",
  "running",
  "completed",
  "failed",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const task = pgTable(
  "task",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    title: text("title").notNull(),
    description: text("description"),
    status: taskStatusEnum("status").notNull().default("pending"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    threadId: uuid("thread_id").references(() => thread.id, {
      onDelete: "set null",
    }),
    projectId: uuid("project_id").references(() => project.id, {
      onDelete: "set null",
    }),
    sprintId: uuid("sprint_id").references(() => sprint.id, {
      onDelete: "set null",
    }),
    agentModel: text("agent_model"),
    acceptanceCriteria: text("acceptance_criteria"),
    tags: jsonb("tags").$type<string[]>(),
    dependencies: jsonb("dependencies").$type<string[]>(),
    retryCount: integer("retry_count").notNull().default(0),
    retryAfter: timestamp("retry_after", { withTimezone: true }),
    errorMessage: text("error_message"),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    assignedTo: text("assigned_to"),
    costEstimate: numeric("cost_estimate"),
    actualCost: numeric("actual_cost"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("task_workspace_id_idx").on(table.workspaceId),
    index("task_thread_id_idx").on(table.threadId),
    index("task_project_id_idx").on(table.projectId),
    index("task_sprint_id_idx").on(table.sprintId),
    index("task_status_idx").on(table.status),
  ],
);
