# E45-S03 - Agent Turn Tracing

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 3-4
- Status: Not Started

## Goal

Instrument the HTTP API server with per-request OTel spans. Every inbound HTTP request creates a span with method, route, status code, and duration. DB queries within request handlers produce child spans with table, operation type, and query duration. Auth verification produces its own span.

## Deliverables

- Hono middleware in `apps/api/src/middleware/telemetry.ts` for HTTP request spans
- Drizzle query instrumentation wrapper in `apps/api/src/lib/db.ts`
- Auth span wrapper in `apps/api/src/middleware/auth.ts`
- WebSocket message tracing in `apps/api/src/lib/realtime.ts`

## Dependencies

- E45-S01 (OTel Setup)
- E44-S02 (JWT Session Migration) — auth spans require unified middleware

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
