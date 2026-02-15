# E21-S01: Tasks

## T1: Set up Stripe via Better Auth stripe plugin

- [x] Install `stripe` SDK in `apps/api`
- [x] Configure Stripe in `apps/api/src/routes/billing.ts` with `getStripe()` lazy init
- [x] Add `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` to `.env.example`
- [x] Create tier config and credit packages constants

## T2: Create subscription tiers: Free (limited), Pro (usage-based), Team (multi-user)

- [x] Define tier configuration: Free (5 threads/month, 1 workspace), Pro (unlimited threads, usage-based pricing), Team (multi-user, shared workspaces)
- [x] Create `TIER_CONFIG` with limits and features per tier in `packages/types/src/billing.ts`
- [x] Create `subscription` table in `packages/db/src/schema/billing.ts` with tier, status, Stripe IDs
- [x] Add `subscriptionTier` and `subscriptionStatus` enums

## T3: Implement checkout flow -- Stripe hosted checkout

- [x] Create `POST /api/billing/checkout` route that generates a Stripe checkout session
- [x] Pass `priceId`, `workspaceId`, `successUrl`/`cancelUrl` to checkout session
- [x] Create `useCreateCheckout` hook in `apps/web/src/api/billing.ts`
- [x] Create `POST /api/billing/portal` route for Stripe customer portal

## T4: Handle Stripe webhooks -- subscription created/updated/cancelled

- [x] Create `POST /api/billing/webhook` route with raw body parsing
- [x] Verify webhook signature using `STRIPE_WEBHOOK_SECRET`
- [x] Handle `checkout.session.completed` -- activate subscription or grant credits
- [x] Handle `customer.subscription.updated` -- update tier/status
- [x] Handle `customer.subscription.deleted` -- downgrade to Free tier
- [x] Handle `invoice.payment_failed` -- mark subscription as past due
- [x] Store subscription status in database (subscription table)

## T5: Create subscription status display in settings

- [x] Create `useGetSubscription` hook in `apps/web/src/api/billing.ts`
- [x] Create `GET /api/billing/subscription` route returning current plan details
- [x] Create `useCreatePortalSession` hook for "Manage Subscription" button
- [x] Returns tier config with limits, features, and subscription details
