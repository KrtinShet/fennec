import {
  pgTable,
  text,
  timestamp,
  uuid,
  index,
  jsonb,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";

export const projectStatusEnum = pgEnum("project_status", [
  "active",
  "archived",
]);

export const project = pgTable(
  "project",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    description: text("description"),
    repoUrl: text("repo_url"),
    repoOwner: text("repo_owner"),
    repoName: text("repo_name"),
    defaultBranch: text("default_branch").default("main"),
    languages: jsonb("languages").$type<string[]>(),
    lastCommit: text("last_commit"),
    status: projectStatusEnum("status").default("active").notNull(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("project_workspace_id_idx").on(table.workspaceId)],
);
