import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { thread, threadMessage } from "./thread";

export const turnStatusEnum = pgEnum("turn_status", [
  "pending",
  "processing",
  "completed",
  "failed",
]);

export const permissionModeEnum = pgEnum("permission_mode", ["plan", "full"]);

export const threadTurn = pgTable(
  "thread_turn",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => thread.id, { onDelete: "cascade" }),
    status: turnStatusEnum("status").notNull().default("pending"),
    promptMessageId: uuid("prompt_message_id")
      .notNull()
      .references(() => threadMessage.id, { onDelete: "cascade" }),
    permissionMode: permissionModeEnum("permission_mode")
      .notNull()
      .default("plan"),
    model: text("model").notNull().default("sonnet"),
    retryCount: integer("retry_count").notNull().default(0),
    retryAfter: timestamp("retry_after", { withTimezone: true }),
    errorMessage: text("error_message"),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("thread_turn_thread_id_idx").on(table.threadId),
    index("thread_turn_status_idx").on(table.status),
  ],
);
