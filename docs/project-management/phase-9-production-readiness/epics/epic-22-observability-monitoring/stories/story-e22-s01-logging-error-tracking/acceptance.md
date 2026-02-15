# E22-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Structured logs are produced by all services

- [x] API server logs requests with method, path, status code, and duration
- [x] Daemon logs task lifecycle events with structured fields
- [x] Logs include correlation IDs (requestId, taskId)
- [x] JSON format in production, pretty-print in development

### AC2: Errors are tracked in Sentry

- [x] Unhandled exceptions in API appear in Sentry with stack traces
- [x] Frontend errors in web app appear in Sentry with component context
- [x] Daemon errors appear in Sentry with task context
- [x] Source maps resolve correctly in production error reports

### AC3: Health endpoints return correct status

- [x] `GET /health` returns 200 with uptime and version when service is running
- [x] `GET /ready` returns 200 when database is connected, 503 when not
- [x] Daemon health check reports process and API connection status

### AC4: Uptime monitoring is active

- [x] External monitor checks health endpoints at configured intervals
- [x] Downtime alerts are delivered via configured channels
