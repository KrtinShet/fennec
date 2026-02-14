# E21-S03: Tasks

## T1: Implement per-workspace usage aggregation for billing

- [ ] Create `usageService.getWorkspaceUsage(workspaceId, period)` aggregating token usage, task count, and cost
- [ ] Aggregate by day, week, and month for reporting
- [ ] Break down usage by project and user within workspace
- [ ] Cache aggregated results with TTL for performance
- [ ] Handle multi-workspace usage isolation

## T2: Create usage report API endpoint

- [ ] Create `GET /api/usage/report` route with query params: `workspaceId`, `startDate`, `endDate`, `granularity`
- [ ] Return aggregated usage data: total tokens, total cost, task count, breakdown by project
- [ ] Support CSV export for usage reports
- [ ] Add pagination for large date ranges
- [ ] Require workspace membership for access

## T3: Create usage report page in settings

- [ ] Create `useGetUsageReport` hook in `apps/web/src/api/usage.ts`
- [ ] Build usage report page with date range picker and granularity selector
- [ ] Display usage chart (bar chart by day/week) showing tokens consumed
- [ ] Show summary cards: total cost, total tasks, avg cost per task
- [ ] Add breakdown table by project with sortable columns
- [ ] Add "Export CSV" button for downloadable reports

## T4: Implement usage-based billing for Pro tier (Stripe metered billing)

- [ ] Create Stripe metered price for Pro tier subscription
- [ ] Report usage to Stripe at end of each billing period via `stripe.subscriptionItems.createUsageRecord`
- [ ] Create scheduled job (cron) to report usage daily or on billing cycle
- [ ] Handle usage reporting failures with retry logic
- [ ] Verify metered billing amounts match internal usage tracking
