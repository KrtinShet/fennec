# E21-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Stripe plugin integrates with Better Auth

- [x] Better Auth initializes with Stripe plugin without errors
- [x] Stripe API keys are loaded from environment variables
- [x] Stripe webhook secret is configured for signature verification

### AC2: Users can subscribe to plans via Stripe

- [x] Free tier users see upgrade options in workspace settings
- [x] Clicking "Upgrade to Pro" or "Upgrade to Team" redirects to Stripe checkout
- [x] After successful payment, user is redirected back and subscription is active
- [x] Cancelling checkout returns user to settings without changes

### AC3: Webhook events update subscription status

- [x] `checkout.session.completed` activates the subscription in the database
- [x] `customer.subscription.updated` reflects tier changes
- [x] `customer.subscription.deleted` downgrades to Free tier
- [x] `invoice.payment_failed` marks subscription as past due
- [x] Webhook signature verification rejects invalid payloads

### AC4: Subscription status accurately reflected in UI

- [x] Current tier name, billing period, and next billing date are displayed
- [x] "Manage Subscription" opens Stripe customer portal
- [x] Tier limits are enforced (Free users cannot exceed thread limits)
