# E22-S02: Tasks

## T1: Track key metrics: active sandboxes, thread throughput, agent success rate, avg execution time

- [ ] Create metrics collection service with counters and gauges
- [ ] Track active sandbox count (gauge) -- increment on boot, decrement on teardown
- [ ] Track thread throughput (counter) -- messages processed per minute
- [ ] Track agent success rate (counter) -- successful vs failed task completions
- [ ] Track average execution time (histogram) -- time from task start to completion
- [ ] Track API request latency (histogram) -- per-route response times
- [ ] Expose metrics via `/metrics` endpoint in Prometheus format (or push to metrics service)

## T2: Set up monitoring dashboard (Grafana or similar)

- [ ] Choose and configure monitoring stack (Grafana + Prometheus, or managed service like Datadog)
- [ ] Create dashboard panels for: sandbox utilization, thread throughput, agent success rate
- [ ] Create dashboard panels for: API latency p50/p95/p99, error rate, active users
- [ ] Add time range selectors and auto-refresh
- [ ] Configure data source connections (Prometheus scrape or push)

## T3: Create alerting rules for: high error rate, sandbox boot failures, API latency

- [ ] Define alert: error rate > 5% over 5 minutes
- [ ] Define alert: sandbox boot failure rate > 10% over 10 minutes
- [ ] Define alert: API p95 latency > 2s over 5 minutes
- [ ] Define alert: daemon process unhealthy for > 2 minutes
- [ ] Configure alert delivery channels (Slack webhook, email)
- [ ] Create alert runbook documentation for each alert

## T4: Track and display system health in admin panel

- [ ] Create `GET /api/admin/health` route returning system-wide health summary
- [ ] Include: active sandboxes, pending tasks, error rate (last hour), avg latency
- [ ] Build admin panel page with system health cards and sparkline charts
- [ ] Show recent alerts and their resolution status
- [ ] Restrict admin panel access to admin users only
