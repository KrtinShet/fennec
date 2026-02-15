# Uptime Monitoring Configuration

## Endpoints to Monitor

| Endpoint         | Method | Expected Status | Interval | Timeout |
| ---------------- | ------ | --------------- | -------- | ------- |
| `/api/health`    | GET    | 200             | 30s      | 5s      |
| `/api/ready`     | GET    | 200             | 60s      | 10s     |
| `/api/ws/health` | GET    | 200             | 60s      | 5s      |

## Health Check Response

`GET /api/health` returns:

```json
{
  "status": "ok",
  "uptime": 12345.67,
  "version": "0.1.0"
}
```

## Readiness Check Response

`GET /api/ready` returns 200 when all dependencies are healthy, 503 otherwise:

```json
{
  "status": "ok",
  "dependencies": {
    "database": { "status": "ok", "latencyMs": 2 }
  }
}
```

## Recommended Providers

- **BetterUptime** or **UptimeRobot** for HTTP endpoint monitoring
- **PagerDuty** or **Opsgenie** for alerting/escalation
- Configure alerts for: 2+ consecutive failures on `/api/health`, any failure on `/api/ready`

## Alert Thresholds

- Health endpoint down > 1 minute: Warning
- Health endpoint down > 5 minutes: Critical
- Readiness check failing: Critical (database unreachable)
- Response time > 2s on health: Warning
