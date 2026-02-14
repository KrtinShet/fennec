# E18-S02: Cost Dashboard

## Description

Create a cost overview page with time-series charts, cost breakdowns by project/model/thread, top-spending items, trend indicators, and CSV export functionality.

## Sprint

SPR-09 (Week 17 Day 2-4)

## Dependencies

E18-S01 (cost event tracking and aggregation queries).

## Deliverables

- Cost overview page with time-series chart (daily/weekly/monthly spend)
- Cost breakdown by project, agent model, and thread
- Top-spending threads and tasks display
- Cost trend indicators (up/down vs previous period)
- CSV export of cost data

## Files Modified/Created

- `apps/web/src/app/(workspace)/costs/page.tsx` (new or updated)
- `apps/web/src/components/costs/cost-chart.tsx` (new)
- `apps/web/src/components/costs/cost-breakdown.tsx` (new)
- `apps/web/src/components/costs/cost-trends.tsx` (new)
- `apps/web/src/components/costs/cost-export.tsx` (new)
