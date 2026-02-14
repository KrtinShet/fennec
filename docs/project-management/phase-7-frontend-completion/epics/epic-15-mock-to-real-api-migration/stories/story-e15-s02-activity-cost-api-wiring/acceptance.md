# E15-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Activity feed shows real events

- [ ] Activity page displays events fetched from the real API
- [ ] Events show correct type icons, titles, and timestamps
- [ ] Activity feed updates when new events occur (via polling or WebSocket)
- [ ] Empty state displays correctly when no events exist

### AC2: Cost page shows real cost data

- [ ] Cost page displays spend data fetched from the real API
- [ ] Cost data is grouped correctly by workspace, project, and time period
- [ ] Token counts and USD amounts display accurately
- [ ] Empty state displays correctly when no cost data exists

### AC3: Dashboard aggregates correctly

- [ ] Dashboard shows correct active thread count from real data
- [ ] Dashboard shows correct total cost from real data
- [ ] Dashboard shows recent activity from real data
- [ ] Dashboard shows task status breakdown from real data

### AC4: No mock fallbacks remain

- [ ] `activity.ts`, `cost.ts`, and `dashboard.ts` contain no mock data references
- [ ] All hooks use real API endpoints unconditionally
