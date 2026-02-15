# Phase 9: Production Readiness

## Overview

Phase 9 prepares Fennec v2 for public launch. This phase covers billing and subscription management (Stripe integration, credit system, usage metering), observability and monitoring (structured logging, error tracking, metrics dashboards), and documentation with onboarding flows to ensure new users can get started quickly.

This is the **final phase** -- it depends on all prior phases being stable.

## Goals

- Integrate Stripe for subscription management with Free, Pro, and Team tiers
- Implement a credit system for usage-based billing of agent execution
- Set up structured logging, error tracking, and metrics dashboards for production operations
- Create user documentation covering all major features
- Build a guided onboarding wizard for first-time users

## Epics

| ID  | Epic                                                                             | Priority | Dependencies        | Sprint |
| --- | -------------------------------------------------------------------------------- | -------- | ------------------- | ------ |
| E21 | [Billing & Subscriptions](./epics/epic-21-billing-subscriptions/README.md)       | LOW      | E18 (cost tracking) | SPR-10 |
| E22 | [Observability & Monitoring](./epics/epic-22-observability-monitoring/README.md) | LOW      | All core features   | SPR-11 |
| E23 | [Documentation & Onboarding](./epics/epic-23-documentation-onboarding/README.md) | LOW      | All features stable | SPR-11 |

## Timeline

- **SPR-10** (Week 19-20): Billing & Subscriptions
- **SPR-11** (Week 21-22): Observability + Documentation & Onboarding

## Success Criteria

- [x] Users can subscribe to Free, Pro, or Team plans via Stripe checkout
- [x] Subscription status is accurately displayed and enforced
- [x] Credits deduct on agent execution; users can purchase more credits
- [x] Usage is metered and billed for Pro tier via Stripe metered billing
- [x] Structured logs and error tracking capture all production events
- [x] Metrics dashboard displays key system health indicators
- [x] Alerts fire on error rate spikes, sandbox failures, and API latency issues
- [x] New users can onboard via documentation or guided wizard
- [x] All major features are documented with getting started guides
