import { Hono } from "hono";
import Stripe from "stripe";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import {
  getSubscription,
  getSubscriptionByStripeId,
  getSubscriptionByStripeCustomerId,
  createSubscription,
  updateSubscription,
  getCreditBalance,
  getCreditHistory,
  grantCredits,
  updateAutoReloadSettings,
  getWorkspaceUsage,
  getUsageTimeSeries,
} from "../services/billing";
// Tier configuration (duplicated from @fennec/types to avoid import issues)
const TIER_CONFIG = {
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
} as const;

const CREDIT_PACKAGES = [
  { id: "credits_100", amount: 100, priceUsd: 10, label: "100 credits" },
  { id: "credits_500", amount: 500, priceUsd: 40, label: "500 credits" },
  { id: "credits_1000", amount: 1000, priceUsd: 70, label: "1,000 credits" },
] as const;

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY not configured");
  return new Stripe(key);
}

const billingRoutes = new Hono<AuthEnv>();

// ─── Subscription ───────────────────────────────────────────────────────────

// GET /billing/subscription?workspaceId=...
billingRoutes.get("/billing/subscription", async (c) => {
  try {
    const workspaceId = c.req.query("workspaceId");
    if (!workspaceId)
      return c.json({ error: { message: "workspaceId required" } }, 400);

    const db = getDb();
    const sub = await getSubscription({ db, workspaceId });

    if (!sub) {
      return c.json({
        data: {
          tier: "free",
          status: "active",
          limits: TIER_CONFIG.free.limits,
          features: TIER_CONFIG.free.features,
          subscription: null,
        },
      });
    }

    const tierConfig = TIER_CONFIG[sub.tier];
    return c.json({
      data: {
        tier: sub.tier,
        status: sub.status,
        limits: tierConfig.limits,
        features: tierConfig.features,
        subscription: sub,
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /billing/checkout
billingRoutes.post("/billing/checkout", async (c) => {
  try {
    const userId = c.get("userId");
    const { priceId, workspaceId, successUrl, cancelUrl } = await c.req.json();

    if (!priceId || !workspaceId) {
      return c.json(
        { error: { message: "priceId and workspaceId required" } },
        400,
      );
    }

    const stripe = getStripe();
    const db = getDb();

    // Get or create Stripe customer
    let sub = await getSubscription({ db, workspaceId });
    let customerId = sub?.stripeCustomerId;

    if (!customerId) {
      const customer = await stripe.customers.create({
        metadata: { userId, workspaceId },
      });
      customerId = customer.id;
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      success_url:
        successUrl ??
        `${process.env.BETTER_AUTH_URL}/settings?tab=billing&success=true`,
      cancel_url:
        cancelUrl ?? `${process.env.BETTER_AUTH_URL}/settings?tab=billing`,
      metadata: { workspaceId, userId },
    });

    return c.json({ data: { url: session.url } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /billing/portal
billingRoutes.post("/billing/portal", async (c) => {
  try {
    const { workspaceId } = await c.req.json();
    if (!workspaceId)
      return c.json({ error: { message: "workspaceId required" } }, 400);

    const stripe = getStripe();
    const db = getDb();
    const sub = await getSubscription({ db, workspaceId });

    if (!sub?.stripeCustomerId) {
      return c.json({ error: { message: "No active subscription" } }, 400);
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripeCustomerId,
      return_url: `${process.env.BETTER_AUTH_URL}/settings?tab=billing`,
    });

    return c.json({ data: { url: session.url } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Credits ────────────────────────────────────────────────────────────────

// GET /credits/balance
billingRoutes.get("/credits/balance", async (c) => {
  try {
    const userId = c.get("userId");
    const db = getDb();
    const balance = await getCreditBalance({ db, userId });
    const history = await getCreditHistory({ db, userId, limit: 10 });
    return c.json({ data: { ...balance, recentTransactions: history } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// POST /credits/purchase
billingRoutes.post("/credits/purchase", async (c) => {
  try {
    const userId = c.get("userId");
    const { packageId, successUrl, cancelUrl } = await c.req.json();

    const pkg = CREDIT_PACKAGES.find((p: { id: string }) => p.id === packageId);
    if (!pkg) return c.json({ error: { message: "Invalid package" } }, 400);

    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: pkg.label },
            unit_amount: pkg.priceUsd * 100,
          },
          quantity: 1,
        },
      ],
      success_url:
        successUrl ??
        `${process.env.BETTER_AUTH_URL}/settings?tab=billing&credits=success`,
      cancel_url:
        cancelUrl ?? `${process.env.BETTER_AUTH_URL}/settings?tab=billing`,
      metadata: { userId, packageId, creditAmount: String(pkg.amount) },
    });

    return c.json({ data: { url: session.url } });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// PUT /credits/auto-reload
billingRoutes.put("/credits/auto-reload", async (c) => {
  try {
    const userId = c.get("userId");
    const { enabled, threshold, amount } = await c.req.json();
    const db = getDb();
    await updateAutoReloadSettings({ db, userId, enabled, threshold, amount });
    const balance = await getCreditBalance({ db, userId });
    return c.json({ data: balance });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Usage ──────────────────────────────────────────────────────────────────

// GET /usage/report?workspaceId=...&startDate=...&endDate=...&granularity=...
billingRoutes.get("/usage/report", async (c) => {
  try {
    const workspaceId = c.req.query("workspaceId");
    const startDateStr = c.req.query("startDate");
    const endDateStr = c.req.query("endDate");
    const granularity = (c.req.query("granularity") ?? "day") as
      | "day"
      | "week"
      | "month";

    if (!workspaceId)
      return c.json({ error: { message: "workspaceId required" } }, 400);

    const now = new Date();
    const startDate = startDateStr
      ? new Date(startDateStr)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = endDateStr ? new Date(endDateStr) : now;

    const db = getDb();

    const [summary, timeSeries] = await Promise.all([
      getWorkspaceUsage({ db, workspaceId, startDate, endDate }),
      getUsageTimeSeries({ db, workspaceId, startDate, endDate, granularity }),
    ]);

    const avgCostPerTask =
      summary.taskCount > 0 ? summary.totalCostUsd / summary.taskCount : 0;

    return c.json({
      data: {
        totalTokens: summary.totalTokens,
        totalCostUsd: summary.totalCostUsd,
        taskCount: summary.taskCount,
        avgCostPerTask,
        timeSeries,
        breakdown: [], // TODO: add project breakdown
      },
    });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

// ─── Stripe Webhook ─────────────────────────────────────────────────────────
// This route needs raw body parsing, mounted before auth middleware

const webhookRoutes = new Hono();

webhookRoutes.post("/billing/webhook", async (c) => {
  try {
    const stripe = getStripe();
    const sig = c.req.header("stripe-signature");
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
      return c.json(
        { error: { message: "Missing signature or webhook secret" } },
        400,
      );
    }

    const rawBody = await c.req.text();
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch {
      return c.json({ error: { message: "Invalid webhook signature" } }, 400);
    }

    const db = getDb();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const { workspaceId, userId, packageId, creditAmount } =
          session.metadata ?? {};

        if (packageId && creditAmount && userId) {
          // Credit purchase
          await grantCredits({
            db,
            userId,
            amount: Number(creditAmount),
            type: "purchase",
            description: `Purchased ${creditAmount} credits`,
          });
        } else if (workspaceId && userId && session.subscription) {
          // Subscription checkout
          const stripeSubscription = await stripe.subscriptions.retrieve(
            session.subscription as string,
          );
          const priceId = stripeSubscription.items.data[0]?.price.id;

          // Determine tier from price metadata or default to pro
          const tier =
            (stripeSubscription.metadata?.tier as "pro" | "team") ?? "pro";

          const existing = await getSubscription({ db, workspaceId });
          if (existing) {
            await updateSubscription({
              db,
              id: existing.id,
              updates: {
                tier,
                status: "active",
                stripePriceId: priceId,
                currentPeriodStart: new Date(
                  ((stripeSubscription as unknown as Record<string, number>)
                    .current_period_start ?? 0) * 1000,
                ),
                currentPeriodEnd: new Date(
                  ((stripeSubscription as unknown as Record<string, number>)
                    .current_period_end ?? 0) * 1000,
                ),
              },
            });
          } else {
            await createSubscription({
              db,
              workspaceId,
              userId,
              tier,
              stripeCustomerId: session.customer as string,
              stripeSubscriptionId: session.subscription as string,
              stripePriceId: priceId,
              currentPeriodStart: new Date(
                ((stripeSubscription as unknown as Record<string, number>)
                  .current_period_start ?? 0) * 1000,
              ),
              currentPeriodEnd: new Date(
                ((stripeSubscription as unknown as Record<string, number>)
                  .current_period_end ?? 0) * 1000,
              ),
            });
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const existing = await getSubscriptionByStripeId({
          db,
          stripeSubscriptionId: sub.id,
        });
        if (existing) {
          const status =
            sub.status === "active"
              ? "active"
              : sub.status === "past_due"
                ? "past_due"
                : sub.status === "trialing"
                  ? "trialing"
                  : "incomplete";
          await updateSubscription({
            db,
            id: existing.id,
            updates: {
              status,
              cancelAtPeriodEnd: sub.cancel_at_period_end,
              currentPeriodStart: new Date(
                ((sub as unknown as Record<string, number>)
                  .current_period_start ?? 0) * 1000,
              ),
              currentPeriodEnd: new Date(
                ((sub as unknown as Record<string, number>)
                  .current_period_end ?? 0) * 1000,
              ),
            },
          });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const existing = await getSubscriptionByStripeId({
          db,
          stripeSubscriptionId: sub.id,
        });
        if (existing) {
          await updateSubscription({
            db,
            id: existing.id,
            updates: { tier: "free", status: "cancelled" },
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        if (invoice.customer) {
          const existing = await getSubscriptionByStripeCustomerId({
            db,
            stripeCustomerId: invoice.customer as string,
          });
          if (existing) {
            await updateSubscription({
              db,
              id: existing.id,
              updates: { status: "past_due" },
            });
          }
        }
        break;
      }
    }

    return c.json({ received: true });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { billingRoutes, webhookRoutes as billingWebhookRoutes };
