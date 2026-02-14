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

export const threadStatusEnum = pgEnum("thread_status", ["active", "archived"]);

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
    status: threadStatusEnum("status").notNull().default("active"),
    messageCount: integer("message_count").notNull().default(0),
    lastMessagePreview: text("last_message_preview"),
    sandboxId: text("sandbox_id"),
    sandboxProvider: sandboxProviderEnum("sandbox_provider"),
    sandboxStatus: sandboxStatusEnum("sandbox_status"),
    bootingSubstatus: text("booting_substatus"),
    sessionId: text("session_id"),
    daemonToken: text("daemon_token"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("thread_workspace_id_idx").on(table.workspaceId),
    index("thread_project_id_idx").on(table.projectId),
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
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("thread_message_thread_id_idx").on(table.threadId)],
);
