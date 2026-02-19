# E40-S03 - Refactor Sandbox to Pure Execution Environment

## Overview

- Epic: [E40 - Daemon as Stateless Gateway](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 41 Day 3-5
- Status: Done

## Goal

Remove all daemon code and process management from the sandbox image and provider implementations. Sandboxes become dumb execution environments: a filesystem, a shell, git, and language runtimes. Agent processes run on the gateway host, not inside the sandbox.

## Deliverables

- Docker base image (`containers/base/`) stripped of daemon `.mjs` and IPC socket setup
- `@fennec/sandbox` provider interface updated — no more `setupDaemon()` or daemon-specific env vars
- E2B template updated to remove daemon installation step
- Mock provider updated to match new interface
- All sandbox setup scripts simplified

## Dependencies

- E40-S01 — sandbox environment contract defined
- E40-S02 — gateway service exists so we know what connection mode replaces the daemon socket

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `packages/sandbox/src/types.ts`, `packages/sandbox/src/providers/docker.ts`, `packages/sandbox/src/providers/e2b.ts`, `packages/sandbox/src/providers/mock.ts`, `packages/sandbox/src/providers/daytona.ts`, `apps/api/src/services/sandbox-manager.ts`, `containers/base/Dockerfile`
- Removed: `packages/sandbox/src/daemon.ts`, `packages/sandbox/src/__tests__/daemon.test.ts`
- Tests pass: 62 sandbox tests (8 test files)
- Build clean: `pnpm typecheck` passes (pre-existing cost.ts errors only)
- Acceptance: all criteria verified — daemon removed, `getExecEndpoint()` implemented, `sandboxExecEndpoint` in result
