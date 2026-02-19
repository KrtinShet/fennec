import {
  pgTable,
  timestamp,
  uuid,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { conversation } from "./conversation";
import { executionContext } from "./execution-context";

export const executionRoleEnum = pgEnum("execution_role", [
  "primary",
  "parallel",
  "background",
]);

export const conversationExecution = pgTable(
  "conversation_execution",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    executionContextId: uuid("execution_context_id")
      .notNull()
      .references(() => executionContext.id, { onDelete: "cascade" }),
    role: executionRoleEnum("role").notNull().default("primary"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ce_conversation_execution_unique_idx").on(
      table.conversationId,
      table.executionContextId,
    ),
    index("ce_conversation_id_idx").on(table.conversationId),
  ],
);
