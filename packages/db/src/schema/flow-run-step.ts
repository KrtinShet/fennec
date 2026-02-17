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
import { flowRun } from "./flow";

export const flowRunStepStatusEnum = pgEnum("flow_run_step_status", [
  "pending",
  "running",
  "completed",
  "failed",
  "skipped",
]);

export const flowRunStep = pgTable(
  "flow_run_step",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    flowRunId: uuid("flow_run_id")
      .notNull()
      .references(() => flowRun.id, { onDelete: "cascade" }),
    nodeId: text("node_id").notNull(),
    nodeName: text("node_name"),
    nodeType: text("node_type"),
    status: flowRunStepStatusEnum("status").notNull().default("pending"),
    input: jsonb("input"),
    output: jsonb("output"),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true }),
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
    index("flow_run_step_flow_run_id_idx").on(table.flowRunId),
    index("flow_run_step_status_idx").on(table.status),
  ],
);
