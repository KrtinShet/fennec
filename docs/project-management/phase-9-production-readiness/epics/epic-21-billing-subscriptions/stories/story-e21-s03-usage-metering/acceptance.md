# E21-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Usage is accurately aggregated per workspace

- [x] Usage aggregation produces correct totals for tokens, tasks, and cost
- [x] Breakdown by project and user is accurate
- [x] Multi-workspace isolation prevents cross-workspace data leakage

### AC2: Usage reports are accessible

- [x] Usage report API returns correct data for specified date ranges
- [x] Usage report page displays charts and summary cards
- [x] CSV export downloads a valid file with usage data
- [x] Only workspace members can access workspace usage reports

### AC3: Stripe metered billing works for Pro tier

- [x] Usage records are reported to Stripe on schedule
- [x] Stripe invoices reflect actual usage for the billing period
- [x] Metered billing amounts match internal usage tracking
- [x] Usage reporting failures retry without data loss
