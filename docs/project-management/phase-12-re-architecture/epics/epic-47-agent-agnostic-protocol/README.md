# E47 - Agent-Agnostic Protocol

**Status**: Done
**Priority**: HIGH
**Sprints**: SPR-22, SPR-23
**Phase**: 12 (Re-Architecture)

## Description

Define a strict agent protocol — independent of Claude's `--output-format stream-json` — that every harness must implement. The daemon becomes a protocol gateway that dispatches to harness-specific adapters and emits normalized protocol events. Adding a new agent becomes configuration, not code.

## Problem Statement

Fennec nominally supports 5 agent harnesses (`claudeCode`, `gemini`, `codex`, `amp`, `opencode`) but the daemon, message parsing, and API ingestion are all shaped around Claude's specific output format. The other harnesses are aspirational stubs that don't produce usable output:

- `packages/daemon/src/adapters/gemini.ts`, `codex.ts`, `amp.ts`, `opencode.ts` — implement `IAgentAdapter` but their `parseOutput()` methods return unhandled Claude-shaped objects
- `packages/daemon/src/daemon.ts` — message handling assumes Claude's stream-json event structure
- `apps/api/src/services/daemon-event.ts` — parses Claude-specific message types (`assistant`, `tool_use`, etc.)
- `apps/api/src/services/daemon-event.utils.ts` — Claude-specific content extraction helpers
- No test coverage for non-Claude adapters

This means switching to Gemini or Codex would require touching the daemon core, the API event handler, and the WebSocket broadcast — a 3-layer coupling that makes multi-model support impossible without major refactoring.

## Goals

1. Define a versioned Agent Protocol (input schema, output event schema, tool call format, cost reporting)
2. Implement a Claude adapter that translates `stream-json` to protocol events
3. Implement working adapters for Gemini, Codex, Amp, Opencode
4. Refactor the daemon to speak the protocol — not Claude's format
5. Refactor API `daemon-event.ts` to parse protocol events
6. Add a conformance test suite validating any adapter against the spec
7. Add capability negotiation so context compilation adapts to what each harness supports

## Protocol Overview

```
Input (protocol → harness adapter)
  ├── systemPrompt: string
  ├── messages: { role, content }[]
  ├── tools: ToolDefinition[]
  ├── config: { model, temperature, maxTokens }
  └── sessionId: string | null

Output Events (harness adapter → protocol → daemon)
  ├── text_delta     { content: string, sessionId }
  ├── tool_use       { id, name, arguments, sessionId }
  ├── tool_result    { toolUseId, content, isError }
  ├── error          { code, message, retryable }
  ├── cost_report    { inputTokens, outputTokens, model, pricing }
  └── status_change  { fromStatus, toStatus, sessionId }
```

## Dependencies

- E41 (Domain Service Split) — service boundaries must be clean before daemon refactor
- E42 (Context Compilation Pipeline) — context output feeds protocol input format

## Stories

| Story                                                                       | Title                          | Sprints               | Status |
| --------------------------------------------------------------------------- | ------------------------------ | --------------------- | ------ |
| [E47-S01](./stories/story-e47-s01-agent-protocol-types/README.md)           | Agent Protocol Types           | SPR-22 D1-2           | Done   |
| [E47-S02](./stories/story-e47-s02-claude-cli-adapter/README.md)             | Claude CLI Adapter             | SPR-22 D3-4           | Done   |
| [E47-S03](./stories/story-e47-s03-runtime-registry/README.md)               | Runtime Registry               | SPR-22 D5 – SPR-23 D2 | Done   |
| [E47-S04](./stories/story-e47-s04-protocol-message-normalization/README.md) | Protocol Message Normalization | SPR-23 D2-4           | Done   |
| [E47-S05](./stories/story-e47-s05-tool-call-routing/README.md)              | Tool Call Routing              | SPR-23 D4-5           | Done   |
| [E47-S06](./stories/story-e47-s06-runtime-health-checks/README.md)          | Runtime Health Checks          | SPR-23 D5             | Done   |
| [E47-S07](./stories/story-e47-s07-openai-agents-adapter-stub/README.md)     | OpenAI Agents Adapter Stub     | SPR-23 D5             | Done   |

## Acceptance Criteria

- [x] Agent Protocol spec document written with JSON Schema for input and output events
- [x] Claude adapter passes conformance test suite
- [x] Gemini, Codex, Amp, Opencode adapters pass conformance test suite
- [x] Daemon speaks only protocol events — no Claude-specific code in `daemon.ts`
- [x] `apps/api/src/services/daemon-event.ts` parses protocol events, not Claude format
- [x] Switching harness (e.g., `claude` → `gemini`) requires only a config change
- [x] Capability negotiation: context compiler knows which features each harness supports
- [x] `pnpm typecheck` passes cleanly
- [x] `pnpm test` passes — all daemon and API unit tests green
- [x] CI runs conformance test suite for all adapters

## Technical Scope

### Files to Modify

- `packages/daemon/src/daemon.ts` — refactor message handling to protocol events
- `packages/daemon/src/shared.ts` — update DaemonMessage types to protocol format
- `packages/daemon/src/adapters/claude.ts` — wrap in protocol adapter
- `packages/daemon/src/adapters/gemini.ts`, `codex.ts`, `amp.ts`, `opencode.ts` — implement working protocol adapters
- `apps/api/src/services/daemon-event.ts` — parse protocol events
- `apps/api/src/services/daemon-event.utils.ts` — protocol-aware content extraction

### Files to Create

- `packages/daemon/src/protocol/types.ts` — protocol type definitions
- `packages/daemon/src/protocol/schema.ts` — Zod schemas for protocol validation
- `packages/daemon/src/protocol/conformance.ts` — conformance test harness
- `packages/daemon/src/adapters/protocol-adapter.ts` — base protocol adapter class
- `packages/types/src/agent-protocol.ts` — shared protocol types for API + daemon

## Notes

- Protocol versioning via `x-protocol-version` header in daemon-event POST
- Backward-compatible: Claude adapter produces protocol events, so existing API handler still works when updated to parse protocol format
- Gemini and Codex may not support streaming at the same granularity as Claude — protocol must accommodate batch-mode adapters

## Story Folder

- [Story Index](./stories/README.md)
