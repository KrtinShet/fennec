import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { thread, syncDirectionEnum } from "./thread";
import { user } from "./auth";

export const sessionSync = pgTable(
  "session_sync",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => thread.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    direction: syncDirectionEnum("direction").notNull(),
    sessionId: text("session_id").notNull(),
    commitSha: text("commit_sha"),
    messageCount: integer("message_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("session_sync_thread_id_idx").on(table.threadId),
    index("session_sync_user_id_idx").on(table.userId),
  ],
);
