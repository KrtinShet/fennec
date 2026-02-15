# E22-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Key metrics are collected and exposed

- [x] Active sandbox count, thread throughput, agent success rate, and execution time are tracked
- [x] API request latency is recorded per route
- [x] Metrics are accessible via `/metrics` endpoint or pushed to metrics service

### AC2: Dashboard visualizes system health

- [x] Dashboard displays real-time panels for all key metrics
- [x] Time range selection and auto-refresh work correctly
- [x] Dashboard is accessible to operations team

### AC3: Alerts fire on anomalies

- [x] High error rate alert triggers when threshold is exceeded
- [x] Sandbox boot failure alert triggers on repeated failures
- [x] API latency alert triggers on sustained high latency
- [x] Alerts are delivered to configured channels (Slack, email)

### AC4: Admin panel shows system health

- [x] Admin panel displays system health summary with current metrics
- [x] Recent alerts and their status are visible
- [x] Access is restricted to admin users
