# E03-S01 — Chat Layout

## Meta

| Field | Value |
|-------|-------|
| Epic | E03 - Chat Frontend |
| Sprint | Sprint 2 |
| Planned Window | Week 3 Day 3-5 |
| Status | Done |

## Goal

Build the chat layout with thread sidebar and message area. Reference: sf-builder `chat-layout.tsx` for layout patterns.

## Deliverables

- Chat page at `/chat` (global) and `/projects/[id]/chat` (project-scoped)
- Thread sidebar with create/delete and active selection
- Scrollable message area with auto-scroll behavior
- Text input box with send button and keyboard shortcuts

## Dependencies

- E01-S04 (Layout Shell)
- E02-S02 (Thread CRUD Routes)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/app/chat/`, `apps/web-next/src/components/chat/chat-layout.tsx`
- Build: `pnpm build` (0 errors, 14/14 packages)
- Tests: 234 daemon tests passing
- Commit: 620cde1
- Acceptance: all criteria verified
