# E21: Billing & Subscriptions

## Overview

Integrates Stripe for subscription management and implements a credit-based usage system. Users subscribe to Free, Pro, or Team tiers via Stripe hosted checkout. Agent execution costs deduct from a credit balance that users can top up or auto-reload. Pro tier uses Stripe metered billing for usage-based pricing.

## Priority

LOW -- Needed for launch but not for core functionality.

## Dependencies

- E18 (Cost Intelligence) -- cost tracking data feeds into usage metering and billing

## Stories

| ID      | Story                                                                      | Estimate        | Status      |
| ------- | -------------------------------------------------------------------------- | --------------- | ----------- |
| E21-S01 | [Stripe Integration](./stories/story-e21-s01-stripe-integration/README.md) | Week 19 Day 1-3 | Not Started |
| E21-S02 | [Credit System](./stories/story-e21-s02-credit-system/README.md)           | Week 19 Day 3-5 | Not Started |
| E21-S03 | [Usage Metering](./stories/story-e21-s03-usage-metering/README.md)         | Week 20 Day 1-2 | Not Started |

## Technical Notes

- Use Better Auth Stripe plugin for subscription integration
- Stripe hosted checkout for payment collection (no custom payment forms)
- Credits stored as integer values (1 credit = smallest billable unit)
- Usage metering uses Stripe's metered billing API for Pro tier
- Webhook endpoint handles subscription lifecycle events
