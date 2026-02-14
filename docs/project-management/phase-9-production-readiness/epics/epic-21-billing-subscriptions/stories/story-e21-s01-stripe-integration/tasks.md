# E21-S01: Tasks

## T1: Set up Stripe via Better Auth stripe plugin

- [ ] Install `@better-auth/stripe` plugin and `stripe` SDK
- [ ] Configure Stripe plugin in `packages/auth/src/index.ts` with API keys
- [ ] Create Stripe products and prices for each tier in Stripe dashboard (or via API seed script)
- [ ] Add `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` to env configuration
- [ ] Add `STRIPE_WEBHOOK_SECRET` for webhook signature verification
- [ ] Verify plugin initializes correctly with Better Auth instance

## T2: Create subscription tiers: Free (limited), Pro (usage-based), Team (multi-user)

- [ ] Define tier configuration: Free (5 threads/month, 1 workspace), Pro (unlimited threads, usage-based pricing), Team (multi-user, shared workspaces)
- [ ] Create `subscription_tiers` config object with limits and features per tier
- [ ] Create Stripe products/prices matching each tier
- [ ] Implement tier limit enforcement middleware in API routes
- [ ] Add `subscriptionTier` field to workspace or user model if not present

## T3: Implement checkout flow -- Stripe hosted checkout

- [ ] Create `POST /api/billing/checkout` route that generates a Stripe checkout session
- [ ] Pass `priceId`, `workspaceId`, and `successUrl`/`cancelUrl` to checkout session
- [ ] Create plan selection UI in workspace settings with tier comparison
- [ ] Redirect user to Stripe hosted checkout on plan selection
- [ ] Handle successful return from checkout (redirect to success page)

## T4: Handle Stripe webhooks -- subscription created/updated/cancelled

- [ ] Create `POST /api/billing/webhook` route with raw body parsing
- [ ] Verify webhook signature using `STRIPE_WEBHOOK_SECRET`
- [ ] Handle `checkout.session.completed` -- activate subscription
- [ ] Handle `customer.subscription.updated` -- update tier/status
- [ ] Handle `customer.subscription.deleted` -- downgrade to Free tier
- [ ] Handle `invoice.payment_failed` -- mark subscription as past due
- [ ] Store subscription status in database (subscription table)

## T5: Create subscription status display in settings

- [ ] Create `useGetSubscription` hook in `apps/web/src/api/billing.ts`
- [ ] Create `GET /api/billing/subscription` route returning current plan details
- [ ] Build subscription status card showing: current tier, billing period, next billing date
- [ ] Add "Manage Subscription" button linking to Stripe customer portal
- [ ] Add "Upgrade" CTA for Free tier users
- [ ] Show usage summary relative to tier limits
