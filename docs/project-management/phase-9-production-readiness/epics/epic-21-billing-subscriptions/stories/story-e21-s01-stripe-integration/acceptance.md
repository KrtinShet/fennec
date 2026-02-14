# E21-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Stripe plugin integrates with Better Auth

- [ ] Better Auth initializes with Stripe plugin without errors
- [ ] Stripe API keys are loaded from environment variables
- [ ] Stripe webhook secret is configured for signature verification

### AC2: Users can subscribe to plans via Stripe

- [ ] Free tier users see upgrade options in workspace settings
- [ ] Clicking "Upgrade to Pro" or "Upgrade to Team" redirects to Stripe checkout
- [ ] After successful payment, user is redirected back and subscription is active
- [ ] Cancelling checkout returns user to settings without changes

### AC3: Webhook events update subscription status

- [ ] `checkout.session.completed` activates the subscription in the database
- [ ] `customer.subscription.updated` reflects tier changes
- [ ] `customer.subscription.deleted` downgrades to Free tier
- [ ] `invoice.payment_failed` marks subscription as past due
- [ ] Webhook signature verification rejects invalid payloads

### AC4: Subscription status accurately reflected in UI

- [ ] Current tier name, billing period, and next billing date are displayed
- [ ] "Manage Subscription" opens Stripe customer portal
- [ ] Tier limits are enforced (Free users cannot exceed thread limits)
