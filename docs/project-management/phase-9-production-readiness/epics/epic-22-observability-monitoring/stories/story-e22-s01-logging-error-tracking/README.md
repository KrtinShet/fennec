# E22-S01: Logging & Error Tracking

## Description

Set up structured logging with pino across the API and daemon services, integrate Sentry for error tracking across all applications (API, web, daemon), create health check endpoints, and configure uptime monitoring.

## Sprint

SPR-11 (Week 21 Day 1-2)

## Dependencies

- All core features implemented (Phases 1-8)

## Deliverables

- Pino structured logging configured for API and daemon
- Sentry error tracking for API, web frontend, and daemon
- Health check endpoints (`/health`, `/ready`) for API and daemon
- Uptime monitoring configuration

## Files Modified/Created

- `packages/utils/src/logger.ts` (shared pino logger)
- `apps/api/src/middleware/logger.ts` (request logging middleware)
- `apps/api/src/routes/health.ts`
- `apps/daemon/src/logger.ts`
- `apps/web/src/lib/sentry.ts` (Sentry client init)
- `apps/api/src/lib/sentry.ts` (Sentry server init)
