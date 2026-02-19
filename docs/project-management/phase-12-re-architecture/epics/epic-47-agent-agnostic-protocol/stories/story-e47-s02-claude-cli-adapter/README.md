# E47-S02 - Claude CLI Adapter

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-22
- Status: Planned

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
