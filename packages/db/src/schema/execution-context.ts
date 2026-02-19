import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  integer,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { project } from "./project";
import { user } from "./auth";
import { sandboxProviderEnum, sandboxStatusEnum, lockTypeEnum } from "./thread";

export const executionContextStatusEnum = pgEnum("execution_context_status", [
  "idle",
  "provisioning",
  "booting",
  "running",
  "waiting",
  "complete",
  "error",
  "archived",
]);

export const executionContext = pgTable(
  "execution_context",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => project.id, {
      onDelete: "set null",
    }),
    status: executionContextStatusEnum("status").notNull().default("idle"),
    sandboxId: text("sandbox_id"),
    sandboxProvider: sandboxProviderEnum("sandbox_provider"),
    sandboxStatus: sandboxStatusEnum("sandbox_status"),
    bootingSubstatus: text("booting_substatus"),
    sessionId: text("session_id"),
    daemonToken: text("daemon_token"),
    lockedBy: text("locked_by").references(() => user.id, {
      onDelete: "set null",
    }),
    lockType: lockTypeEnum("lock_type"),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    featureBranch: text("feature_branch"),
    diffFilesChanged: integer("diff_files_changed"),
    diffInsertions: integer("diff_insertions"),
    diffDeletions: integer("diff_deletions"),
    headless: boolean("headless").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("ec_workspace_id_idx").on(table.workspaceId),
    index("ec_sandbox_id_idx").on(table.sandboxId),
    index("ec_locked_by_idx").on(table.lockedBy),
  ],
);
