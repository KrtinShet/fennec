# E02-S01 — Chat DB Schema

## Meta

| Field | Value |
|-------|-------|
| Epic | E02 - Chat Backend (Daemon) |
| Sprint | Sprint 1 |
| Planned Window | Week 2 Day 3 |
| Status | Done |

## Goal

Add `chat_threads` and `chat_messages` tables to the PostgreSQL schema via Drizzle ORM.

## Deliverables

- Drizzle schema additions for chat_threads and chat_messages
- Database migration
- Exported TypeScript types (ChatThread, ChatMessage)

## Dependencies

- None

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `packages/db/src/schema.ts`, `packages/db/src/index.ts`
- Build: `pnpm build --filter @fennec/db` (0 errors)
- Commit: f65c095
- Acceptance: all criteria verified
