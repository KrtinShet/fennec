# E22-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Structured logs are produced by all services

- [ ] API server logs requests with method, path, status code, and duration
- [ ] Daemon logs task lifecycle events with structured fields
- [ ] Logs include correlation IDs (requestId, taskId)
- [ ] JSON format in production, pretty-print in development

### AC2: Errors are tracked in Sentry

- [ ] Unhandled exceptions in API appear in Sentry with stack traces
- [ ] Frontend errors in web app appear in Sentry with component context
- [ ] Daemon errors appear in Sentry with task context
- [ ] Source maps resolve correctly in production error reports

### AC3: Health endpoints return correct status

- [ ] `GET /health` returns 200 with uptime and version when service is running
- [ ] `GET /ready` returns 200 when database is connected, 503 when not
- [ ] Daemon health check reports process and API connection status

### AC4: Uptime monitoring is active

- [ ] External monitor checks health endpoints at configured intervals
- [ ] Downtime alerts are delivered via configured channels
