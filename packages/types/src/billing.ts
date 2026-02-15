// ─── Subscription Types ─────────────────────────────────────────────────────

export type SubscriptionTier = "free" | "pro" | "team";
export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "cancelled"
  | "trialing"
  | "incomplete";

export interface TierLimits {
  threadsPerMonth: number;
  workspaces: number;
  usageBased: boolean;
  teamMembers: number;
}

export const TIER_CONFIG: Record<
  SubscriptionTier,
  { name: string; limits: TierLimits; features: string[] }
> = {
  free: {
    name: "Free",
    limits: {
      threadsPerMonth: 5,
      workspaces: 1,
      usageBased: false,
      teamMembers: 1,
    },
    features: ["5 threads/month", "1 workspace", "Community support"],
  },
  pro: {
    name: "Pro",
    limits: {
      threadsPerMonth: Infinity,
      workspaces: 5,
      usageBased: true,
      teamMembers: 1,
    },
    features: [
      "Unlimited threads",
      "Usage-based pricing",
      "5 workspaces",
      "Priority support",
    ],
  },
  team: {
    name: "Team",
    limits: {
      threadsPerMonth: Infinity,
      workspaces: Infinity,
      usageBased: true,
      teamMembers: Infinity,
    },
    features: [
      "Unlimited threads",
      "Unlimited workspaces",
      "Multi-user collaboration",
      "Usage-based pricing",
      "Dedicated support",
    ],
  },
};

export interface Subscription {
  id: string;
  workspaceId: string;
  userId: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  stripePriceId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Credit Types ───────────────────────────────────────────────────────────

export type CreditType =
  | "signup_bonus"
  | "purchase"
  | "auto_reload"
  | "deduction"
  | "refund";

export interface CreditTransaction {
  id: string;
  userId: string;
  amount: number;
  type: CreditType;
  description: string | null;
  taskId: string | null;
  createdAt: string;
}

export interface CreditBalance {
  userId: string;
  balance: number;
  autoReloadEnabled: boolean;
  autoReloadThreshold: number;
  autoReloadAmount: number;
  updatedAt: string;
}

export const CREDIT_PACKAGES = [
  { id: "credits_100", amount: 100, priceUsd: 10, label: "100 credits" },
  { id: "credits_500", amount: 500, priceUsd: 40, label: "500 credits" },
  { id: "credits_1000", amount: 1000, priceUsd: 70, label: "1,000 credits" },
] as const;

export const TOKENS_PER_CREDIT = 1000;

// ─── Usage Types ────────────────────────────────────────────────────────────

export type UsageGranularity = "day" | "week" | "month";

export interface UsageRecord {
  id: string;
  workspaceId: string;
  userId: string;
  periodStart: string;
  periodEnd: string;
  totalTokens: number;
  totalCostUsd: number;
  taskCount: number;
  reportedToStripe: boolean;
  createdAt: string;
}

export interface UsageReport {
  totalTokens: number;
  totalCostUsd: number;
  taskCount: number;
  avgCostPerTask: number;
  breakdown: UsageBreakdownEntry[];
  timeSeries: UsageTimeSeriesEntry[];
}

export interface UsageBreakdownEntry {
  projectId: string;
  projectName: string;
  totalTokens: number;
  totalCostUsd: number;
  taskCount: number;
}

export interface UsageTimeSeriesEntry {
  period: string;
  totalTokens: number;
  totalCostUsd: number;
  taskCount: number;
}
