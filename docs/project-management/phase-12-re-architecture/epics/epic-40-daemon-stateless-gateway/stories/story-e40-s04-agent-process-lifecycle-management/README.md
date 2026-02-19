# E40-S04 - Agent Process Lifecycle Management

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 1-3
- Status: Done

## Goal

Build the `ProcessManager` inside the gateway that spawns Claude CLI agent processes, tracks sessions across turns (using `--resume`), handles process restarts, and cleans up orphaned processes on timeout or gateway shutdown.

## Deliverables

- `ProcessManager` class in `apps/gateway/src/lib/process-manager.ts`
- Session registry: in-memory map of `sessionId → { pid, requestId, startedAt, lastActivity }`
- Process spawning: Claude CLI invoked with correct flags (`--output-format stream-json`, `--resume <sessionId>`)
- Process monitoring: stdout/stderr streaming captured and forwarded to result delivery
- Cleanup: idle session timeout, graceful shutdown drain, orphan process reaping

## Dependencies

- E40-S02 — gateway HTTP scaffold exists so ProcessManager can be wired into execute handler
- E40-S03 — sandbox exec endpoint available to pass as env to Claude CLI process

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/gateway/src/lib/process-manager.ts`, `apps/gateway/src/routes/execute.ts`, `apps/gateway/src/index.ts`
- New test file: `apps/gateway/src/__tests__/process-manager.test.ts` (27 tests)
- Tests pass: 44 gateway tests (27 new + 17 existing), all passing
- Build clean: `pnpm --filter @fennec/gateway typecheck` passes
- Acceptance: all criteria verified — spawn, --resume, stdout streaming, idle timeout, drainAndShutdown
