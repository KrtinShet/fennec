# E01-S04: Sandbox Orchestration

## Description

Build the high-level orchestration layer that sits above individual providers. This layer handles the full sandbox lifecycle: provision a sandbox, clone the repository, run setup scripts, install the daemon, and return a ready-to-use session. This is the API that consumers (the API server, the daemon service) call -- they never interact with providers directly.

## Sprint

SPR-01 (Week 2 Day 1-2)

## Dependencies

- E01-S01 (interfaces)
- E01-S02 or E01-S03 (at least one provider implemented)

## Deliverables

- `packages/sandbox/src/sandbox.ts` -- high-level orchestration
- `packages/sandbox/src/setup.ts` -- one-time and per-run setup
- `packages/sandbox/src/env.ts` -- environment variable injection
- `packages/sandbox/src/daemon.ts` -- daemon installation into sandbox

## Files Modified/Created

- `packages/sandbox/src/sandbox.ts`
- `packages/sandbox/src/setup.ts`
- `packages/sandbox/src/env.ts`
- `packages/sandbox/src/daemon.ts`
- `packages/sandbox/src/index.ts` (updated exports)
