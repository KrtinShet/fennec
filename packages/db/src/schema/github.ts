import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { thread } from "./thread";

export const githubPrStateEnum = pgEnum("github_pr_state", [
  "open",
  "closed",
  "merged",
]);

export const githubCheckRunStatusEnum = pgEnum("github_check_run_status", [
  "queued",
  "in_progress",
  "completed",
]);

export const githubPr = pgTable(
  "github_pr",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    threadId: uuid("thread_id").references(() => thread.id, {
      onDelete: "set null",
    }),
    prNumber: integer("pr_number").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    state: githubPrStateEnum("state").notNull().default("open"),
    headBranch: text("head_branch").notNull(),
    baseBranch: text("base_branch").notNull(),
    htmlUrl: text("html_url").notNull(),
    draft: boolean("draft").notNull().default(false),
    installationId: integer("installation_id").notNull(),
    repoFullName: text("repo_full_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("github_pr_thread_id_idx").on(table.threadId),
    index("github_pr_pr_number_idx").on(table.prNumber),
    index("github_pr_head_branch_idx").on(table.headBranch),
    index("github_pr_repo_full_name_idx").on(table.repoFullName),
  ],
);

export const githubCheckRun = pgTable(
  "github_check_run",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    threadId: uuid("thread_id").references(() => thread.id, {
      onDelete: "set null",
    }),
    checkRunId: integer("check_run_id").notNull(),
    name: text("name").notNull(),
    status: githubCheckRunStatusEnum("status").notNull().default("queued"),
    conclusion: text("conclusion"),
    headSha: text("head_sha").notNull(),
    htmlUrl: text("html_url"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("github_check_run_thread_id_idx").on(table.threadId),
    index("github_check_run_head_sha_idx").on(table.headSha),
  ],
);
