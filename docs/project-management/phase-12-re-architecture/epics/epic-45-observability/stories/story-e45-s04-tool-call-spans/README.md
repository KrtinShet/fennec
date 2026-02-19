# E45-S04 - Tool Call Spans

## Overview

- Epic: [E45 - First-Class Observability](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 1-2
- Status: Not Started

## Goal

Propagate OTel trace context through WebSocket messages and daemon event payloads. The frontend receives a `traceId` in every WebSocket message that it can display in developer tools. Daemon events carry `traceparent` header so spans created in the daemon are children of the API-originated trace.

## Deliverables

- Trace context injection in `apps/api/src/lib/realtime.ts` WebSocket message emitter
- `traceparent` header in daemon event payloads (`packages/daemon/src/deliver.ts`)
- Trace context extraction in `apps/api/src/routes/daemon-event.ts`
- Frontend `traceId` display in thread debug panel (`apps/web/src/components/`)
- Context propagation utility in `packages/utils/src/telemetry.ts`

## Dependencies

- E45-S01 (OTel Setup)
- E45-S02 (Execution Trace Model) — root trace must exist before context can be propagated

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
