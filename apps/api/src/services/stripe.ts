import Stripe from "stripe";

// ─── Stripe Client Abstraction ───────────────────────────────────────────────
// Wraps the Stripe SDK with lazy initialization. Works gracefully when
// STRIPE_SECRET_KEY is not set (dev/test) — callers check `isConfigured()`.

let _stripe: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY not configured");
    _stripe = new Stripe(key);
  }
  return _stripe;
}

// ─── Customer Management ────────────────────────────────────────────────────

export async function createCustomer(metadata: {
  userId: string;
  workspaceId: string;
  email?: string;
}): Promise<Stripe.Customer> {
  const stripe = getStripe();
  return stripe.customers.create({
    email: metadata.email,
    metadata: {
      userId: metadata.userId,
      workspaceId: metadata.workspaceId,
    },
  });
}

// ─── Checkout Sessions ──────────────────────────────────────────────────────

export async function createCheckoutSession(params: {
  customerId: string;
  priceId: string;
  workspaceId: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  return stripe.checkout.sessions.create({
    customer: params.customerId,
    mode: "subscription",
    line_items: [{ price: params.priceId, quantity: 1 }],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: {
      workspaceId: params.workspaceId,
      userId: params.userId,
    },
  });
}

export async function createCreditCheckoutSession(params: {
  packageLabel: string;
  priceUsdCents: number;
  userId: string;
  packageId: string;
  creditAmount: number;
  successUrl: string;
  cancelUrl: string;
}): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  return stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: { name: params.packageLabel },
          unit_amount: params.priceUsdCents,
        },
        quantity: 1,
      },
    ],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: {
      userId: params.userId,
      packageId: params.packageId,
      creditAmount: String(params.creditAmount),
    },
  });
}

// ─── Portal Sessions ────────────────────────────────────────────────────────

export async function createPortalSession(params: {
  customerId: string;
  returnUrl: string;
}): Promise<Stripe.BillingPortal.Session> {
  const stripe = getStripe();
  return stripe.billingPortal.sessions.create({
    customer: params.customerId,
    return_url: params.returnUrl,
  });
}

// ─── Subscription Retrieval ─────────────────────────────────────────────────

export async function retrieveSubscription(
  subscriptionId: string,
): Promise<Stripe.Subscription> {
  const stripe = getStripe();
  return stripe.subscriptions.retrieve(subscriptionId);
}

// ─── Webhook Verification ───────────────────────────────────────────────────

export function constructWebhookEvent(
  rawBody: string,
  signature: string,
  secret: string,
): Stripe.Event {
  const stripe = getStripe();
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}
