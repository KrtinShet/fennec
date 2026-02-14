# E02-S01: Daemon Core & Unix Socket Server

## Description

Build the core daemon process including the Unix socket server for local control, the FennecDaemon class that manages active processes, and the foundational utilities for buffer management and process lifecycle. This is the skeleton that the agent adapter and message delivery plug into.

## Sprint

SPR-01 (Week 2 Day 1-3)

## Dependencies

- E01-S01 (sandbox types for context)

## Deliverables

- `packages/daemon/package.json` with dependencies
- `packages/daemon/src/runtime.ts` -- Unix socket server
- `packages/daemon/src/daemon.ts` -- FennecDaemon class
- `packages/daemon/src/shared.ts` -- message types and schemas
- `packages/daemon/src/utils.ts` -- buffer and process utilities
- `packages/daemon/src/retry.ts` -- RetryBackoff class

## Files Modified/Created

- `packages/daemon/package.json`
- `packages/daemon/tsconfig.json`
- `packages/daemon/src/runtime.ts`
- `packages/daemon/src/daemon.ts`
- `packages/daemon/src/shared.ts`
- `packages/daemon/src/utils.ts`
- `packages/daemon/src/retry.ts`
- `packages/daemon/src/index.ts`
