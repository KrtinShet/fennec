# E38-S02 - Implement Execution Context Service

## Overview

- Epic: [E38 - Thread & Execution Context Separation](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 2-3
- Status: Not Started

## Goal

Build the new `execution-context` service in `apps/api/src/services/` with full CRUD, headless execution support, and parallel-context-per-conversation capability. Wire it to the sandbox manager and queue processor so executions can run independently of any UI conversation.

## Deliverables

- `apps/api/src/services/execution-context.ts` — pure service functions with `db` injection
- `apps/api/src/routes/execution-context.ts` — Hono route handlers under `/api/execution-contexts`
- Updated `apps/api/src/services/sandbox-manager.ts` — bind sandbox to `executionContextId` instead of `threadId`
- Updated `apps/api/src/services/queue.ts` — `executeTask()` creates/reuses an execution context; no longer writes sandbox fields to `thread` table
- Service types added to `apps/api/src/services/types.ts`

## Dependencies

- E38-S01 must be complete (schema and types exist)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
