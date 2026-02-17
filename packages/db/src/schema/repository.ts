import {
  pgTable,
  text,
  timestamp,
  uuid,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { project } from "./project";

export const repository = pgTable(
  "repository",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    projectId: uuid("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    owner: text("owner"),
    name: text("name").notNull(),
    defaultBranch: text("default_branch").default("main"),
    label: text("label"),
    languages: jsonb("languages").$type<string[]>(),
    lastCommit: text("last_commit"),
    lastCommitAt: timestamp("last_commit_at", { withTimezone: true }),
    status: text("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("repository_project_id_idx").on(table.projectId)],
);
