# E39-S02 - Implement PgNotify Service

## Overview

- Epic: [E39 - Event-Driven Architecture](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 2-4
- Status: Not Started

## Goal

Implement the `PgNotifyService` — a PostgreSQL `LISTEN/NOTIFY` wrapper that holds a dedicated (non-pooled) connection, subscribes to Fennec event channels, dispatches to typed handlers, and reconnects automatically on connection loss. Implement `LocalEventBus` (in-memory EventEmitter) and `CompositeEventBus`. Export all from `packages/realtime`.

## Deliverables

- `packages/realtime/src/pg-notify.ts` — `PgNotifyService` class
- `packages/realtime/src/local-event-bus.ts` — `LocalEventBus` class (EventEmitter wrapper)
- `packages/realtime/src/composite-event-bus.ts` — `CompositeEventBus` that fans out to both
- Updated `packages/realtime/src/index.ts` — export all new classes
- `apps/api/src/lib/event-bus.ts` — singleton event bus instance initialized at API startup
- Unit tests in `packages/realtime/src/__tests__/`

## Dependencies

- E39-S01 must be complete (types and channel constants exist)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
