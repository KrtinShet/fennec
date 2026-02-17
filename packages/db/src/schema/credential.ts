import {
  pgTable,
  text,
  timestamp,
  uuid,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";

export const credentialTypeEnum = pgEnum("credential_type", [
  "api_key",
  "oauth",
  "platform",
]);

export const credentialStatusEnum = pgEnum("credential_status", [
  "valid",
  "invalid",
  "untested",
]);

export const credential = pgTable(
  "credential",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    type: credentialTypeEnum("type").notNull(),
    encryptedValue: text("encrypted_value"),
    status: credentialStatusEnum("status").notNull().default("untested"),
    lastValidatedAt: timestamp("last_validated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("credential_workspace_id_idx").on(table.workspaceId),
    index("credential_workspace_provider_idx").on(
      table.workspaceId,
      table.provider,
    ),
  ],
);
