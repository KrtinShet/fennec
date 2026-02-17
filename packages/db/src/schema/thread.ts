import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  jsonb,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { project } from "./project";
import { user } from "./auth";

export const lockTypeEnum = pgEnum("lock_type", ["local", "cloud"]);

export const messageSourceEnum = pgEnum("message_source", [
  "web",
  "cloud",
  "local",
  "system",
  "telegram",
]);

export const syncDirectionEnum = pgEnum("sync_direction", [
  "upload",
  "download",
]);

export const threadStatusEnum = pgEnum("thread_status", [
  "active",
  "working",
  "awaiting_input",
  "complete",
  "archived",
  "locked",
]);

export const sandboxStatusEnum = pgEnum("sandbox_status", [
  "provisioning",
  "booting",
  "running",
  "paused",
  "hibernated",
  "stopped",
  "error",
]);

export const sandboxProviderEnum = pgEnum("sandbox_provider", [
  "e2b",
  "docker",
  "daytona",
  "mock",
]);

export const agentTypeEnum = pgEnum("agent_type", [
  "claude",
  "gemini",
  "codex",
  "amp",
  "opencode",
]);

export const threadTypeEnum = pgEnum("thread_type", [
  "meeting_notes",
  "brainstorm",
  "planning",
  "debug",
  "freeform",
]);

export const messageRoleEnum = pgEnum("message_role", [
  "user",
  "assistant",
  "system",
]);

export const thread = pgTable(
  "thread",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    title: text("title"),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => project.id, {
      onDelete: "set null",
    }),
    type: threadTypeEnum("type").notNull().default("freeform"),
    agentType: agentTypeEnum("agent_type").default("claude"),
    agentModel: text("agent_model"),
    status: threadStatusEnum("status").notNull().default("active"),
    messageCount: integer("message_count").notNull().default(0),
    lastMessagePreview: text("last_message_preview"),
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
    diffFilesChanged: integer("diff_files_changed"),
    diffInsertions: integer("diff_insertions"),
    diffDeletions: integer("diff_deletions"),
    featureBranch: text("feature_branch"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("thread_workspace_id_idx").on(table.workspaceId),
    index("thread_project_id_idx").on(table.projectId),
    index("thread_locked_by_idx").on(table.lockedBy),
  ],
);

export const threadMessage = pgTable(
  "thread_message",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => thread.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata"),
    source: messageSourceEnum("source").notNull().default("web"),
    agentSessionId: text("agent_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("thread_message_thread_id_idx").on(table.threadId)],
);
