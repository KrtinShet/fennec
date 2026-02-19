# E47-S01 - Design Agent Protocol Specification

**Status**: Not Started
**Priority**: HIGH
**Sprint**: SPR-22 (Days 1-2)
**Epic**: [E47 - Agent-Agnostic Protocol](../../README.md)

## Goal

Write the formal Agent Protocol specification: input schema, output event schema, tool call format, cost reporting, and versioning strategy. This spec is the contract all adapters must implement.

## Problem Statement

The current daemon speaks Claude's `--output-format stream-json` directly. There is no protocol abstraction. `packages/daemon/src/shared.ts` defines `DaemonMessageClaude` — a Claude-specific message type that bleeds into every layer. Writing a Gemini adapter means understanding Claude's output format and working backwards.

A formal protocol spec eliminates this: every harness implements the same interface. The daemon core never needs to know which harness is running.

## Solution

Define a JSON Schema + Zod-typed Agent Protocol with:

- **Input**: how to tell any agent what to do (prompt, tools, config)
- **Output events**: what any agent can emit (text, tool calls, errors, cost, status)
- **Versioning**: `x-agent-protocol-version` header for future backward compatibility

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- `packages/daemon/src/shared.ts` — current Claude-shaped message types (to be replaced)
- `packages/daemon/src/adapter.types.ts` — existing `IAgentAdapter` interface
- `packages/daemon/src/adapters/claude.ts` — Claude adapter as reference for what protocol must express
- Existing `AgentMessage` type in `adapter.types.ts` — current generic message type

## Risks & Mitigations

| Risk                                                               | Mitigation                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| Over-specifying protocol — locks out future agents                 | Keep protocol minimal; agents declare unsupported features via capabilities          |
| Under-specifying — different adapters interpret events differently | Include worked examples in spec for each event type                                  |
| Tool call format differs across harnesses                          | Normalize to `{ id, name, arguments: Record<string, unknown> }` — adapters translate |
