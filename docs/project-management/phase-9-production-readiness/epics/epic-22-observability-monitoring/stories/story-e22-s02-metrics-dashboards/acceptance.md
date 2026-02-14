# E22-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Key metrics are collected and exposed

- [ ] Active sandbox count, thread throughput, agent success rate, and execution time are tracked
- [ ] API request latency is recorded per route
- [ ] Metrics are accessible via `/metrics` endpoint or pushed to metrics service

### AC2: Dashboard visualizes system health

- [ ] Dashboard displays real-time panels for all key metrics
- [ ] Time range selection and auto-refresh work correctly
- [ ] Dashboard is accessible to operations team

### AC3: Alerts fire on anomalies

- [ ] High error rate alert triggers when threshold is exceeded
- [ ] Sandbox boot failure alert triggers on repeated failures
- [ ] API latency alert triggers on sustained high latency
- [ ] Alerts are delivered to configured channels (Slack, email)

### AC4: Admin panel shows system health

- [ ] Admin panel displays system health summary with current metrics
- [ ] Recent alerts and their status are visible
- [ ] Access is restricted to admin users
