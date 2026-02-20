# Alerting Rules

## Critical Alerts

### High Error Rate

- **Condition**: API error rate > 5% over 5 minutes
- **Query**: `rate(fennec_api_errors_total[5m]) / rate(fennec_api_requests_total[5m]) > 0.05`
- **Severity**: Critical
- **Runbook**: Check API logs for error patterns. Common causes: database connectivity, external service failures, deployment issues.

### Sandbox Boot Failures

- **Condition**: Sandbox boot failure rate > 10% over 10 minutes
- **Query**: `rate(fennec_sandbox_boot_failures_total[10m]) / rate(fennec_sandbox_boots_total[10m]) > 0.1`
- **Severity**: Critical
- **Runbook**: Check Docker/E2B service health. Verify container image availability. Check resource limits (CPU, memory, disk).

### API Latency Spike

- **Condition**: p95 latency > 2s over 5 minutes
- **Query**: `histogram_quantile(0.95, rate(fennec_api_request_duration_seconds_bucket[5m])) > 2`
- **Severity**: Critical
- **Runbook**: Check database query performance. Look for N+1 queries or missing indexes. Check for resource contention.

### Daemon Process Unhealthy

- **Condition**: Daemon health check failing for > 2 minutes
- **Query**: `up{job="fennec-daemon"} == 0 for 2m`
- **Severity**: Critical
- **Runbook**: SSH into sandbox and check daemon process. Restart if needed. Check daemon logs for crash reasons.

## Warning Alerts

### Elevated Error Rate

- **Condition**: Error rate > 1% over 10 minutes
- **Query**: `rate(fennec_api_errors_total[10m]) / rate(fennec_api_requests_total[10m]) > 0.01`
- **Severity**: Warning

### High Sandbox Utilization

- **Condition**: Active sandboxes > 80% of limit
- **Query**: `fennec_active_sandboxes / fennec_sandbox_limit > 0.8`
- **Severity**: Warning
- **Runbook**: Consider scaling sandbox capacity or reviewing idle sandbox cleanup thresholds.

## Delivery Channels

| Channel                | Use For                                | Configuration                              |
| ---------------------- | -------------------------------------- | ------------------------------------------ |
| Slack `#fennec-alerts` | All critical alerts                    | Webhook URL in Grafana notification policy |
| Email (on-call)        | Critical alerts unacknowledged > 15min | PagerDuty/Opsgenie escalation              |
| Slack `#fennec-ops`    | Warning alerts                         | Webhook URL in Grafana notification policy |
