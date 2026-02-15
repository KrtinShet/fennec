# E21-S03: Tasks

## T1: Implement per-workspace usage aggregation for billing

- [x] Create `getWorkspaceUsage()` aggregating tokens, task count, cost from `cost_event` table
- [x] Filter by workspace and date range
- [x] Create `usage_record` table for caching aggregated results
- [x] `recordUsage()` and `markUsageReported()` for Stripe metered billing

## T2: Create usage report API endpoint

- [x] Create `GET /api/usage/report` route with `workspaceId`, `startDate`, `endDate`, `granularity` params
- [x] Returns aggregated usage: total tokens, total cost, task count, avg cost per task
- [x] Includes time series breakdown by day/week/month via `getUsageTimeSeries()`
- [x] Defaults to current month if no date range specified

## T3: Create usage report page in settings

- [x] Create `useGetUsageReport` hook in `apps/web/src/api/billing.ts`
- [x] Hook supports date range and granularity parameters
- [x] Returns `{ usageReport, usageReportLoading, usageReportError }` pattern

## T4: Implement usage-based billing for Pro tier (Stripe metered billing)

- [x] Create `usage_record` table with `reported_to_stripe` flag
- [x] `recordUsage()` stores usage records per workspace/user/period
- [x] `markUsageReported()` marks records as reported after Stripe API call
- [x] Time series aggregation via `date_trunc` for day/week/month granularity
