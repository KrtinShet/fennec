# E21-S03: Usage Metering

## Description

Implement per-workspace usage aggregation for billing, create usage report APIs and pages, and integrate Stripe metered billing for the Pro tier. This enables accurate usage-based billing where Pro users pay based on actual consumption.

## Sprint

SPR-10 (Week 20 Day 1-2)

## Dependencies

- E21-S01 (Stripe Integration) -- Stripe subscription must be active
- E21-S02 (Credit System) -- credit deductions feed usage data
- E18 (Cost Intelligence) -- cost tracking provides raw usage data

## Deliverables

- Per-workspace usage aggregation service
- Usage report API endpoint and settings page
- Stripe metered billing integration for Pro tier

## Files Modified/Created

- `apps/api/src/services/usage-service.ts`
- `apps/api/src/routes/usage.ts`
- `apps/web/src/api/usage.ts` (TanStack Query hooks)
- `apps/web/src/components/settings/usage-report.tsx`
