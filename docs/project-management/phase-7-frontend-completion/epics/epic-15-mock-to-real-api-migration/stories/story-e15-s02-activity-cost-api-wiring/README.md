# E15-S02: Activity & Cost API Wiring

## Description

Verify that activity and cost API routes exist and return the correct data shape, then wire the `activity.ts`, `cost.ts`, and `dashboard.ts` hooks to real endpoints with mock fallbacks removed.

## Sprint

SPR-07 (Week 13 Day 2-3)

## Dependencies

E15-S01 (mock removal groundwork), E03 (API services).

## Deliverables

- Activity feed shows real events from the API
- Cost page shows real cost data from the API
- Dashboard aggregates real data from activity and cost endpoints

## Files Modified/Created

- `apps/web/src/api/activity.ts`
- `apps/web/src/api/cost.ts`
- `apps/web/src/api/dashboard.ts`
- `apps/api/src/routes/activity.ts` (verify/update)
- `apps/api/src/routes/cost.ts` (verify/update)
