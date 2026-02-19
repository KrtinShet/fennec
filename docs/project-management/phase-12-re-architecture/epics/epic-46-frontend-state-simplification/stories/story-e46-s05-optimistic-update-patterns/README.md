# E46-S05 - Optimistic Update Patterns

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Implement optimistic updates for high-frequency user actions (task status changes, thread message sends, thread archive/complete) so the UI responds instantly while the API request is in flight. Roll back on failure.

## Deliverables

- Optimistic update pattern implemented for `useUpdateTask` (status changes)
- Optimistic update pattern implemented for `useSendMessage` / `useDispatchMessage`
- Optimistic update pattern implemented for `useArchiveThread` and `useCompleteThread`
- Shared `createOptimisticMutation` utility for consistent rollback behavior

## Dependencies

- E46-S02 (Query Key Normalization) — optimistic updates need predictable cache keys
- E46-S03 (Thread State Consolidation) — thread messages must be cache-only before optimistic writes work

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
