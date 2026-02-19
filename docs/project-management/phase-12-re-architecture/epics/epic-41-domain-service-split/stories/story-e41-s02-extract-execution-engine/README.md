# E41-S02 - Extract Execution Engine

## Overview

- Epic: [E41 - Domain Service Split](../../README.md)
- Sprint: Sprint 21-22
- Planned window: Week 42 Day 3-5
- Status: Done

## Goal

Move `queue.ts`, `turn-processor.ts`, `sandbox-manager.ts`, and the `daemon-event` route into a new `apps/execution/` process. The execution engine owns all agent execution: polling for work, provisioning sandboxes, dispatching to the daemon gateway, and receiving execution callbacks.

## Deliverables

- New `apps/execution/` package with its own entry point and Hono server
- `ThreadQueueProcessor` and `TurnProcessor` running in the execution engine process
- `sandbox-manager.ts` moved and importable within the execution engine
- `/api/daemon-event` route mounted in execution engine (not API server)
- API server cleaned of all execution-related service imports
- pg LISTEN handlers for `execution_engine:task_queued` and `execution_engine:turn_pending`

## Dependencies

- E41-S01 — service boundary map approved
- E40-S02 — gateway client must exist before wiring execution engine dispatch
- E39 — pg LISTEN/NOTIFY infrastructure in place

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/execution/` (20 new files — index.ts, app.ts, 5 lib files, 6 service files, daemon-event route)
- Modified: `apps/api/src/index.ts` (FENNEC_DEPLOYMENT_MODE conditional execution service startup)
- Tests pass: 124 API tests, 44 gateway tests — all passing
- Build clean: `pnpm --filter @fennec/execution-engine build` (62KB bundle), typecheck passes
- Acceptance: execution engine scaffolded and runnable; api files kept for monolith mode (deletion deferred to E41-S03 when split is validated in production)
