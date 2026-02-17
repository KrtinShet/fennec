import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  numeric,
  integer,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";
import { workspace } from "./workspace";
import { task } from "./task";

// ─── Enums ──────────────────────────────────────────────────────────────────

export const subscriptionTierEnum = pgEnum("subscription_tier", [
  "free",
  "pro",
  "team",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "past_due",
  "cancelled",
  "trialing",
  "incomplete",
]);

export const creditTypeEnum = pgEnum("credit_type", [
  "signup_bonus",
  "purchase",
  "auto_reload",
  "deduction",
  "refund",
]);

// ─── Subscription ───────────────────────────────────────────────────────────

export const subscription = pgTable(
  "subscription",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tier: subscriptionTierEnum("tier").notNull().default("free"),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    stripePriceId: text("stripe_price_id"),
    currentPeriodStart: timestamp("current_period_start", {
      withTimezone: true,
    }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("subscription_workspace_id_idx").on(table.workspaceId),
    index("subscription_user_id_idx").on(table.userId),
    index("subscription_stripe_customer_id_idx").on(table.stripeCustomerId),
    index("subscription_stripe_subscription_id_idx").on(
      table.stripeSubscriptionId,
    ),
  ],
);

// ─── Credits ────────────────────────────────────────────────────────────────

export const userCredit = pgTable(
  "user_credit",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    type: creditTypeEnum("type").notNull(),
    description: text("description"),
    taskId: uuid("task_id").references(() => task.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("user_credit_user_id_idx").on(table.userId),
    index("user_credit_type_idx").on(table.type),
    index("user_credit_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const userCreditBalance = pgTable("user_credit_balance", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  balance: numeric("balance", { precision: 10, scale: 2 })
    .notNull()
    .default("0"),
  autoReloadEnabled: boolean("auto_reload_enabled").default(false),
  autoReloadThreshold: numeric("auto_reload_threshold", {
    precision: 10,
    scale: 2,
  }).default("10"),
  autoReloadAmount: integer("auto_reload_amount").default(100),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// ─── Usage Aggregation ──────────────────────────────────────────────────────

export const usageRecord = pgTable(
  "usage_record",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    totalTokens: integer("total_tokens").notNull().default(0),
    totalCostUsd: numeric("total_cost_usd", { precision: 10, scale: 2 })
      .notNull()
      .default("0"),
    taskCount: integer("task_count").notNull().default(0),
    reportedToStripe: boolean("reported_to_stripe").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("usage_record_workspace_id_idx").on(table.workspaceId),
    index("usage_record_user_id_idx").on(table.userId),
    index("usage_record_period_idx").on(table.periodStart, table.periodEnd),
  ],
);
