import { pgTable, text, timestamp, uuid, integer } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { repository } from "./repository";

export const setupScript = pgTable("setup_script", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  repositoryId: uuid("repository_id")
    .notNull()
    .references(() => repository.id, { onDelete: "cascade" })
    .unique(),
  content: text("content").notNull(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastExitCode: integer("last_exit_code"),
  lastDurationMs: integer("last_duration_ms"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
