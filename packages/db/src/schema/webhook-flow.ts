import {
  pgTable,
  text,
  timestamp,
  uuid,
  jsonb,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { flow } from "./flow";

export const webhookFlowMapping = pgTable(
  "webhook_flow_mapping",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(), // e.g., 'github.push', 'github.pr_opened'
    flowId: uuid("flow_id")
      .notNull()
      .references(() => flow.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(true),
    config: jsonb("config"), // Additional configuration (filters, mappings)
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("webhook_flow_mapping_workspace_id_idx").on(table.workspaceId),
    index("webhook_flow_mapping_event_type_idx").on(table.eventType),
    index("webhook_flow_mapping_flow_id_idx").on(table.flowId),
  ],
);
