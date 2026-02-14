# E18-S03: Budget Controls

## Description

Add budget settings to workspaces with daily/weekly/monthly limits, implement soft warnings at 80% budget utilization, hard stops at 100% that block new thread execution, and an optional model auto-downgrade feature.

## Sprint

SPR-09 (Week 17 Day 4-5)

## Dependencies

E18-S01 (cost event tracking), E18-S02 (cost dashboard for utilization display).

## Deliverables

- Budget settings in workspace configuration (daily/weekly/monthly limits)
- Soft warning notifications at 80% budget utilization
- Hard stop that blocks new thread execution at 100% budget
- Model auto-downgrade option (Opus -> Sonnet -> Haiku)
- Budget utilization display on dashboard

## Files Modified/Created

- `packages/db/src/schema/workspace.ts` (updated with budget fields)
- `apps/api/src/services/budget.ts` (new)
- `apps/api/src/routes/workspace.ts` (updated)
- `apps/web/src/components/settings/budget-settings.tsx` (new)
- `apps/web/src/components/costs/budget-utilization.tsx` (new)
- `apps/daemon/src/budget-check.ts` (new)
