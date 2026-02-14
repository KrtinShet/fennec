# E18-S01: Cost Event Tracking

## Description

Ensure the daemon event handler captures `total_cost_usd` from agent result events and inserts cost event records with thread, task, workspace, model, token counts, and USD cost. Create aggregation queries for cost reporting by multiple dimensions.

## Sprint

SPR-09 (Week 17 Day 1-2)

## Dependencies

E03 (API Execution Services) -- daemon must be emitting agent result events.

## Deliverables

- Daemon captures cost data from every agent execution
- Cost event records stored with full dimensional data
- Aggregation queries by workspace, project, thread, and time period
- Cost summary displayed in thread detail view

## Files Modified/Created

- `apps/daemon/src/event-handler.ts` (updated)
- `packages/db/src/schema/cost-event.ts` (new or updated)
- `apps/api/src/services/cost.ts` (new)
- `apps/api/src/routes/cost.ts` (updated)
- Thread detail view component (updated)
