# E47-S02 - Claude CLI Adapter

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Wrap the existing Claude CLI daemon logic (`packages/daemon/src/claude.ts` + `adapters/claude.ts`) into a `ClaudeCliAdapter` that implements the `AgentRuntime` interface. The adapter translates Claude's `--output-format stream-json` events into protocol events.

## Deliverables

- `ClaudeCliAdapter` class implementing `AgentRuntime` from E47-S01
- Translation layer: Claude stream-json → `ProtocolEvent` for all event types
- Claude-specific session management (session ID passthrough, `--continue` flag)
- Existing daemon behavior preserved — this is a refactor, not a rewrite

## Dependencies

- E47-S01 (Agent Protocol Types) — needs `AgentRuntime` interface and `ProtocolEvent` types

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `packages/daemon/src/adapters/claude-protocol-adapter.ts`
- Tests: `packages/daemon/src/__tests__/claude-protocol-adapter.test.ts` — 18 tests passing (30 total in package)
- Typecheck: `pnpm --filter @fennec/daemon typecheck` — clean
- Acceptance: all criteria verified
