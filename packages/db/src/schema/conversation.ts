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
import { agentTypeEnum, messageRoleEnum, messageSourceEnum } from "./thread";

export const conversationTypeEnum = pgEnum("conversation_type", [
  "freeform",
  "planning",
  "debug",
  "brainstorm",
  "meeting_notes",
]);

export const conversationStatusEnum = pgEnum("conversation_status", [
  "active",
  "awaiting_input",
  "complete",
  "archived",
]);

export const conversation = pgTable(
  "conversation",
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
    title: text("title"),
    type: conversationTypeEnum("type").notNull().default("freeform"),
    status: conversationStatusEnum("status").notNull().default("active"),
    messageCount: integer("message_count").notNull().default(0),
    lastMessagePreview: text("last_message_preview"),
    agentType: agentTypeEnum("agent_type").default("claude"),
    agentModel: text("agent_model"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("conversation_workspace_id_idx").on(table.workspaceId),
    index("conversation_project_id_idx").on(table.projectId),
  ],
);

export const conversationMessage = pgTable(
  "conversation_message",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata"),
    source: messageSourceEnum("source").notNull().default("web"),
    agentSessionId: text("agent_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("conversation_message_conversation_id_idx").on(table.conversationId),
  ],
);
