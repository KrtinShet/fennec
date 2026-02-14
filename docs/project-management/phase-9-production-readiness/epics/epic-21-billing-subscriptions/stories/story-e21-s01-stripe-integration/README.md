# E21-S01: Stripe Integration

## Description

Set up Stripe subscription management using the Better Auth Stripe plugin. Define subscription tiers (Free, Pro, Team), implement Stripe hosted checkout for payment collection, handle webhook events for subscription lifecycle changes, and display subscription status in workspace settings.

## Sprint

SPR-10 (Week 19 Day 1-3)

## Dependencies

- E18 (Cost Intelligence) -- cost data informs billing decisions

## Deliverables

- Better Auth Stripe plugin configured with subscription products
- Stripe hosted checkout flow for plan selection
- Webhook handler for subscription lifecycle events
- Subscription status display in workspace settings page

## Files Modified/Created

- `packages/auth/src/index.ts` (add Stripe plugin config)
- `apps/api/src/routes/billing.ts` (checkout and webhook routes)
- `apps/web/src/components/settings/subscription-settings.tsx`
- `apps/web/src/api/billing.ts` (TanStack Query hooks)
