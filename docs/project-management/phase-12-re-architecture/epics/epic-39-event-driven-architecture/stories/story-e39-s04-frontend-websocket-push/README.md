# E39-S04 - Replace Frontend Polling with WebSocket Push

## Overview

- Epic: [E39 - Event-Driven Architecture](../../README.md)
- Sprint: Sprint 21
- Planned window: Week 42 Day 1-3
- Status: Done

## Goal

Eliminate all `refetchInterval` configurations in `apps/web/src/api/` TanStack Query hooks. Replace with server-pushed cache invalidation via WebSocket: the API server sends a `query_invalidation` event over the existing WebSocket connection containing the query keys that need to be re-fetched. The frontend receives the push and calls `queryClient.invalidateQueries()` for only the affected keys.

## Deliverables

- Updated `apps/web/src/hooks/use-realtime-events.ts` — handles `query_invalidation` WebSocket messages
- `apps/web/src/lib/query-invalidation.ts` — centralized invalidation handler
- Updated all `apps/web/src/api/*.ts` hooks — `refetchInterval` removed
- Updated API WebSocket broadcast in `apps/api/src/` — pushes `query_invalidation` payload
- Updated `packages/realtime/src/websocket.ts` — server sends typed invalidation events

## Dependencies

- E39-S02 (event bus implemented)
- E39-S03 (events published from server side)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/api/src/lib/ws-invalidation.ts`, `apps/web/src/lib/query-invalidation.ts`, `apps/web/src/contexts/websocket-context.tsx`, `packages/realtime/src/types.ts`
- Tests pass: `pnpm test` (websocket: 10/10)
- Build clean: `pnpm typecheck` passes (pre-existing cost.ts errors only)
- Acceptance: all criteria verified — zero `refetchInterval` in `apps/web/src/api/`, WS push implemented, 50ms deduplication
