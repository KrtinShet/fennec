# E40-S04 - Agent Process Lifecycle Management

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 1-3
- Status: Not Started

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
