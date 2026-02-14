# E22-S01: Tasks

## T1: Set up structured logging (pino) across API and daemon

- [ ] Install `pino` and `pino-pretty` (dev) packages
- [ ] Create shared logger factory in `packages/utils/src/logger.ts` with configurable log level
- [ ] Configure JSON output for production, pretty-print for development
- [ ] Add request logging middleware to API server (method, path, status, duration)
- [ ] Add structured logging to daemon process (task lifecycle, sandbox events)
- [ ] Include correlation IDs (requestId, taskId, threadId) in all log entries
- [ ] Configure log rotation or streaming to external service

## T2: Set up error tracking (Sentry) for API, web, and daemon

- [ ] Install `@sentry/node` for API and daemon, `@sentry/nextjs` for web
- [ ] Initialize Sentry in API server entry point with DSN from env
- [ ] Initialize Sentry in Next.js app (`sentry.client.config.ts`, `sentry.server.config.ts`)
- [ ] Initialize Sentry in daemon entry point
- [ ] Configure source maps upload for production builds
- [ ] Add Sentry error boundary to web app root layout
- [ ] Tag errors with workspace, project, and user context where available

## T3: Create health check endpoints for API and daemon

- [ ] Create `GET /health` endpoint returning `{ status: "ok", uptime, version }`
- [ ] Create `GET /ready` endpoint that checks database connectivity and returns readiness
- [ ] Add daemon health check (process alive, connection to API healthy)
- [ ] Return appropriate HTTP status codes (200 for healthy, 503 for unhealthy)
- [ ] Include dependency status in readiness check (database, Redis if used, Stripe)

## T4: Set up uptime monitoring

- [ ] Configure external uptime monitor (e.g., UptimeRobot, Better Uptime) for health endpoints
- [ ] Set up alerting for downtime (email, Slack webhook)
- [ ] Configure check intervals (60s for health, 300s for full readiness)
- [ ] Create status page configuration (optional, for public status)
