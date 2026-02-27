# E03-S04 — Streaming + Thread Management

## Meta

| Field | Value |
|-------|-------|
| Epic | E03 - Chat Frontend |
| Sprint | Sprint 2 |
| Planned Window | Week 4 Day 4-5 |
| Status | Done |

## Goal

Connect the chat frontend to the SSE streaming backend and implement thread management UI.

## Deliverables

- SSE streaming hook (`useChatStream`) for real-time message rendering
- Spawn + stream integration for agent conversations
- Thread CRUD UI (create, rename, delete, switch)
- Cancel/stop button for in-progress streams

## Dependencies

- E03-S01 (Chat Layout)
- E02-S03 (Agent-Chat Bridge)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/hooks/use-chat-stream.ts`, `apps/web-next/src/components/chat/thread-sidebar.tsx`
- Build: `pnpm build` (0 errors, 14/14 packages)
- Tests: 234 daemon tests passing
- Commit: ea3f3d1
- Acceptance: all criteria verified
