import {
  pgTable,
  text,
  timestamp,
  uuid,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";
import { workspace } from "./workspace";

export const tokenTypeEnum = pgEnum("token_type", [
  "session",
  "cli",
  "daemon",
  "webhook",
]);

export const tokens = pgTable(
  "tokens",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id").references(() => workspace.id, {
      onDelete: "cascade",
    }),
    type: tokenTypeEnum("type").notNull(),
    hash: text("hash").notNull(),
    scopes: text("scopes").array().notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    lastUsedAt: timestamp("last_used_at"),
    createdAt: timestamp("created_at")
      .notNull()
      .default(sql`now()`),
  },
  (table) => [
    index("tokens_user_id_idx").on(table.userId),
    uniqueIndex("tokens_hash_idx").on(table.hash),
    index("tokens_workspace_id_idx").on(table.workspaceId),
  ],
);
