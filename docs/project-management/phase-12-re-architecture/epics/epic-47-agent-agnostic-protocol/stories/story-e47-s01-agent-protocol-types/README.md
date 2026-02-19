# E47-S01 - Agent Protocol Types

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Define the canonical AgentRuntime, AgentTurn, AgentMessage, and ToolCall interfaces in `packages/types` that all agent adapters must implement. This is the protocol specification — the contract between Fennec and any agent harness.

## Deliverables

- `packages/types/src/agent-protocol.ts` with versioned protocol types
- Input schema: `AgentInput` (system prompt, messages, tools, config, session)
- Output event types: `TextDelta`, `ToolUse`, `ToolResult`, `Error`, `CostReport`, `StatusChange`
- `AgentRuntime` interface: `spawn()`, `send()`, `kill()`, `getCapabilities()`
- Zod validation schemas for all protocol types in `packages/daemon/src/protocol/schema.ts`
- Protocol version constant (`AGENT_PROTOCOL_VERSION = "1.0"`)

## Dependencies

- E42 (Context Compilation Pipeline) — context output shape informs protocol input format

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `packages/types/src/agent-protocol.ts`, `packages/daemon/src/protocol/schema.ts`
- Exported from: `packages/types/src/index.ts`
- Typecheck: `pnpm --filter @fennec/types typecheck && pnpm --filter @fennec/daemon typecheck` — both clean
- Acceptance: all criteria verified
