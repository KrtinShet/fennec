import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  integer,
  index,
  boolean,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { workspace } from "./workspace";
import { project } from "./project";

export const skillTypeEnum = pgEnum("skill_type", [
  "instruction",
  "rule",
  "template",
]);

export const skill = pgTable(
  "skill",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    projectId: uuid("project_id").references(() => project.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    type: skillTypeEnum("type").notNull().default("instruction"),
    content: text("content").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("skill_workspace_id_idx").on(table.workspaceId),
    index("skill_project_id_idx").on(table.projectId),
    index("skill_slug_idx").on(table.slug),
  ],
);
