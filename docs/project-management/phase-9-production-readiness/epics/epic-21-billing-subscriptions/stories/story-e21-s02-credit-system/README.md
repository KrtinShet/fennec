# E21-S02: Credit System

## Description

Implement a credit-based usage system for agent execution billing. Users receive credits upon signup and can purchase more via Stripe. Credits are deducted based on token usage during agent execution. Low-balance warnings and auto-reload options prevent interruption.

## Sprint

SPR-10 (Week 19 Day 3-5)

## Dependencies

- E21-S01 (Stripe Integration) -- Stripe must be set up for credit purchases

## Deliverables

- Database tables for credit tracking (`user_credits`, `user_credit_balance`)
- Credit grant mechanisms (signup bonus, Stripe purchase, auto-reload)
- Credit deduction logic tied to agent execution token usage
- Credit balance display and purchase flow in web UI
- Low-balance warning notifications

## Files Modified/Created

- `packages/db/src/schema/credits.ts` (new tables)
- `apps/api/src/routes/credits.ts` (credit API routes)
- `apps/api/src/services/credit-service.ts` (deduction and grant logic)
- `apps/web/src/api/credits.ts` (TanStack Query hooks)
- `apps/web/src/components/settings/credit-balance.tsx`
