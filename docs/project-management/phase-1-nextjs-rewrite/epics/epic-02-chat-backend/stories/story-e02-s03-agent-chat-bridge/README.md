# E02-S03 — Agent-Chat Bridge

## Meta

| Field | Value |
|-------|-------|
| Epic | E02 - Chat Backend (Daemon) |
| Sprint | Sprint 2 |
| Planned Window | Week 3 Day 1-3 |
| Status | Done |

## Goal

Bridge the chat frontend to the agent-claude-code plugin — spawn agents for chat, stream JSONL output to browser via SSE, forward user messages via stdin.

## Deliverables

- Chat spawn endpoint (POST /api/chat/threads/:id/spawn)
- SSE streaming endpoint (GET /api/chat/threads/:id/stream) with JSONL-to-SSE translation
- Message forwarding endpoint (POST /api/chat/threads/:id/send)
- Context builder for thread history
- Cleanup logic on agent exit

## Dependencies

- E02-S01 (Chat DB Schema)
- E02-S02 (Thread CRUD Routes)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/daemon/src/routes/chat.ts`, `apps/daemon/src/services/chat-bridge.ts`
- Build: `pnpm build` (0 errors, 14/14 packages)
- Tests: 234 daemon tests passing
- Commit: 1eee19e
- Acceptance: all criteria verified
