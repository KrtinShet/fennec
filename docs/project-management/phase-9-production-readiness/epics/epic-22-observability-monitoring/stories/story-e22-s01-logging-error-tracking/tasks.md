# E22-S01: Tasks

## T1: Set up structured logging (pino) across API and daemon

- [x] Install `pino` and `pino-pretty` (dev) packages
- [x] Create shared logger factory in `packages/utils/src/logger.ts` with configurable log level
- [x] Configure JSON output for production, pretty-print for development
- [x] Add request logging middleware to API server (method, path, status, duration)
- [x] Add structured logging to daemon process (task lifecycle, sandbox events)
- [x] Include correlation IDs (requestId, taskId, threadId) in all log entries
- [x] Configure log rotation or streaming to external service

## T2: Set up error tracking (Sentry) for API, web, and daemon

- [x] Install `@sentry/node` for API and daemon, `@sentry/nextjs` for web
- [x] Initialize Sentry in API server entry point with DSN from env
- [x] Initialize Sentry in Next.js app (`sentry.client.config.ts`, `sentry.server.config.ts`)
- [x] Initialize Sentry in daemon entry point
- [x] Configure source maps upload for production builds
- [x] Add Sentry error boundary to web app root layout
- [x] Tag errors with workspace, project, and user context where available

## T3: Create health check endpoints for API and daemon

- [x] Create `GET /health` endpoint returning `{ status: "ok", uptime, version }`
- [x] Create `GET /ready` endpoint that checks database connectivity and returns readiness
- [x] Add daemon health check (process alive, connection to API healthy)
- [x] Return appropriate HTTP status codes (200 for healthy, 503 for unhealthy)
- [x] Include dependency status in readiness check (database, Redis if used, Stripe)

## T4: Set up uptime monitoring

- [x] Configure external uptime monitor (e.g., UptimeRobot, Better Uptime) for health endpoints
- [x] Set up alerting for downtime (email, Slack webhook)
- [x] Configure check intervals (60s for health, 300s for full readiness)
- [x] Create status page configuration (optional, for public status)
