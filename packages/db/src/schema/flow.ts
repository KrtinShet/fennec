import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { project } from "./project";

export const flowStatusEnum = pgEnum("flow_status", [
  "active",
  "disabled",
  "draft",
]);

export const flowRunStatusEnum = pgEnum("flow_run_status", [
  "running",
  "pending_approval",
  "approved",
  "rejected",
  "failed",
  "completed",
]);

export const flowApprovalStatusEnum = pgEnum("flow_approval_status", [
  "pending",
  "approved",
  "rejected",
]);

export const flowTemplate = pgTable("flow_template", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  config: jsonb("config"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const flow = pgTable(
  "flow",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    description: text("description"),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    templateId: uuid("template_id").references(() => flowTemplate.id, {
      onDelete: "set null",
    }),
    config: jsonb("config"),
    status: flowStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("flow_project_id_idx").on(table.projectId),
    index("flow_template_id_idx").on(table.templateId),
    index("flow_status_idx").on(table.status),
  ],
);

export const flowRun = pgTable(
  "flow_run",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    flowId: uuid("flow_id")
      .notNull()
      .references(() => flow.id, { onDelete: "cascade" }),
    status: flowRunStatusEnum("status").notNull().default("running"),
    input: jsonb("input"),
    output: jsonb("output"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("flow_run_flow_id_idx").on(table.flowId),
    index("flow_run_status_idx").on(table.status),
  ],
);

export const flowApproval = pgTable(
  "flow_approval",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    flowRunId: uuid("flow_run_id")
      .notNull()
      .references(() => flowRun.id, { onDelete: "cascade" }),
    status: flowApprovalStatusEnum("status").notNull().default("pending"),
    approvedBy: text("approved_by"),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("flow_approval_flow_run_id_idx").on(table.flowRunId),
    index("flow_approval_status_idx").on(table.status),
  ],
);
