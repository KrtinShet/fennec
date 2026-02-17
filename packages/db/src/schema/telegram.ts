import { pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { integration } from "./integration";
import { workspace } from "./workspace";
import { project } from "./project";
import { thread } from "./thread";

export const telegramChatMapping = pgTable(
  "telegram_chat_mapping",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    integrationId: uuid("integration_id")
      .notNull()
      .references(() => integration.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    telegramChatId: text("telegram_chat_id").notNull(),
    activeThreadId: uuid("active_thread_id").references(() => thread.id, {
      onDelete: "set null",
    }),
    chatTitle: text("chat_title"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("telegram_chat_mapping_telegram_chat_id_idx").on(
      table.telegramChatId,
    ),
    index("telegram_chat_mapping_integration_id_idx").on(table.integrationId),
    index("telegram_chat_mapping_active_thread_id_idx").on(
      table.activeThreadId,
    ),
  ],
);
