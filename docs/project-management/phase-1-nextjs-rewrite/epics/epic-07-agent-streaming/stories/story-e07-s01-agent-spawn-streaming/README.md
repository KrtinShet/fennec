# E07-S01 — Agent Spawn + Output Streaming

## Story Info

| Field | Value |
|-------|-------|
| Epic | E07 - Agent Streaming in Chat |
| Sprint | Sprint 5 |
| Planned Window | Week 9 Day 1-3 |
| Status | Done |
| Estimate | 12 hours (2 days) |

## Goal

Enable spawning execution agents from chat and streaming their output into the conversation.

## Deliverables

- Execution spawn from chat
- JSONL→SSE streaming of agent output into message thread
- Task linkage

## Dependencies

- E02-S03 (agent-chat bridge)
- E03-S04 (streaming)

## Files

- [Tasks](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot

- Implemented in `apps/daemon/src/stores/chat-agent-manager.ts`, `apps/daemon/src/routes/chat.ts`, `apps/web-next/src/components/chat/execution-*.tsx`, `apps/web-next/src/hooks/use-chat-stream.ts`
- Build: 14/14 packages, 321 tests passing (234 daemon + 87 MCP)
