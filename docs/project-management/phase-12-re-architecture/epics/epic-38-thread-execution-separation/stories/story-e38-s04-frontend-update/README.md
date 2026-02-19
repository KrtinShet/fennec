# E38-S04 - Update Frontend for Conversation + Execution Context

## Overview

- Epic: [E38 - Thread & Execution Context Separation](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 4-5
- Status: Done

## Goal

Update the Next.js frontend to consume the new Conversation and ExecutionContext APIs. Replace `apps/web/src/api/thread.ts` data hooks with separate `conversation.ts` and `execution-context.ts` hook files. Update chat components to subscribe to `conversation:` WebSocket channels. Add an execution context viewer panel showing parallel agent status.

## Deliverables

- `apps/web/src/api/conversation.ts` — TanStack Query hooks for conversation CRUD and messages
- `apps/web/src/api/execution-context.ts` — TanStack Query hooks for execution context queries and mutations
- Updated `apps/web/src/types/chat.ts` — replace `ExtendedThread` with `Conversation` and `ExecutionContext` types
- Updated chat components: `apps/web/src/components/thread/` → `apps/web/src/components/conversation/`
- `apps/web/src/components/conversation/ExecutionContextPanel.tsx` — parallel agent status viewer
- Updated WebSocket hook `apps/web/src/hooks/use-realtime-events.ts` to subscribe to `conversation:` channel

## Dependencies

- E38-S03 must be complete (API routes available)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/web/src/api/conversation.ts`, `apps/web/src/api/execution-context.ts`, `apps/web/src/components/conversation/ExecutionContextPanel.tsx`, `apps/web/src/types/chat.ts`, `apps/web/src/types/index.ts`
- Tests pass: `pnpm test` (49/51 — 2 pre-existing middleware failures)
- Build clean: `pnpm typecheck` (no new errors)
- Acceptance: 10/11 criteria verified (WebSocket channel rename deferred to migration window)
