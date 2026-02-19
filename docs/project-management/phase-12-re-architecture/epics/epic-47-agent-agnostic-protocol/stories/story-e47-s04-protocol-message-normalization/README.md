# E47-S04 - Protocol Message Normalization

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Normalize Claude stream-json, OpenAI SSE, Gemini streaming, and custom formats into the canonical `ProtocolEvent` format. The daemon and API consume only protocol events — never raw agent output.

## Deliverables

- Normalization functions per agent format: `normalizeClaudeOutput()`, `normalizeOpenAISSE()`, `normalizeGeminiStream()`
- Refactored `apps/api/src/services/daemon-event.ts` to parse `ProtocolEvent` instead of Claude-specific types
- Refactored `apps/api/src/services/daemon-event.utils.ts` to extract content from protocol events
- All WebSocket broadcasts emit protocol-format messages

## Dependencies

- E47-S01 (Agent Protocol Types) — needs `ProtocolEvent` types
- E47-S02 (Claude CLI Adapter) — Claude adapter produces protocol events

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
