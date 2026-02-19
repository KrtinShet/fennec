# E40-S05 - Integration Testing

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 3-5
- Status: Done

## Goal

Verify the full gateway pipeline end-to-end: API server dispatches execution request to gateway, gateway spawns Claude CLI process against a sandbox, results stream back and are stored in the DB. Also validate failure injection scenarios.

## Deliverables

- Integration test suite in `e2e/gateway/` covering Docker sandbox path
- Integration test suite covering E2B sandbox path (if E2B credentials available)
- Chaos tests: sandbox crash mid-execution, agent process crash, gateway restart during active session
- Test harness with controllable mock Claude CLI binary for deterministic testing

## Dependencies

- E40-S02, E40-S03, E40-S04 — all gateway implementation complete
- Local Docker daemon available for Docker integration tests

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `e2e/gateway/` (5 test files, mock-claude.ts, harness.ts, vitest.config.ts)
- Tests pass: 10 passed, 1 skipped (E2B — no credentials), 44 unit tests still pass
- Build clean: `pnpm typecheck` passes
- Acceptance: core criteria verified — mock CLI, happy path, resume, agent crash, capacity, E2B skip; full DB-level E2E deferred to E41-S02
