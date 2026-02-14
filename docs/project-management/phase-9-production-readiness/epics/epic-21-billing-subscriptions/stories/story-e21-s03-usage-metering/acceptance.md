# E21-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Usage is accurately aggregated per workspace

- [ ] Usage aggregation produces correct totals for tokens, tasks, and cost
- [ ] Breakdown by project and user is accurate
- [ ] Multi-workspace isolation prevents cross-workspace data leakage

### AC2: Usage reports are accessible

- [ ] Usage report API returns correct data for specified date ranges
- [ ] Usage report page displays charts and summary cards
- [ ] CSV export downloads a valid file with usage data
- [ ] Only workspace members can access workspace usage reports

### AC3: Stripe metered billing works for Pro tier

- [ ] Usage records are reported to Stripe on schedule
- [ ] Stripe invoices reflect actual usage for the billing period
- [ ] Metered billing amounts match internal usage tracking
- [ ] Usage reporting failures retry without data loss
