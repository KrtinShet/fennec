# E46-S07 - Real-time Cache Invalidation

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Wire WebSocket events to targeted React Query cache invalidations so that real-time updates are precise (no full refetch) and the UI stays in sync with server state without polling.

## Deliverables

- WebSocket event handlers in `websocket-context.tsx` that call `queryClient.setQueryData` or `queryClient.invalidateQueries` per event type
- Granular invalidation map: which events invalidate which query keys
- `use-realtime-events.ts` refactored to be a thin dispatch layer (event → cache update) instead of maintaining its own state
- No polling-based refetch intervals on any query (currently some hooks use `refetchInterval`)

## Dependencies

- E46-S02 (Query Key Normalization) — invalidation targets must use factory keys
- E46-S03 (Thread State Consolidation) — thread stream must write to cache
- E46-S04 (Task State Consolidation) — task stream must write to cache
- E39 (Event-Driven Architecture) — WebSocket event schema must be stable

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
