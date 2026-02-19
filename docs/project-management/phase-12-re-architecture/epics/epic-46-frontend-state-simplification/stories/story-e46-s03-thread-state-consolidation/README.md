# E46-S03 - Thread State Consolidation

## Overview

- Epic: [E46 - Frontend State Simplification](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Remove duplicated thread message state maintained by streaming hooks and local component state. Establish a single `useThreadMessages` hook backed by TanStack Query as the sole source of truth for thread message data.

## Deliverables

- Single `useThreadMessages` hook that combines query data with real-time stream updates
- `use-thread-stream.ts` refactored to write directly into the React Query cache instead of maintaining parallel state
- Thread components consume messages exclusively from the query cache
- No useState for message lists in any thread component

## Dependencies

- E46-S02 (Query Key Normalization) — needs consistent query keys for thread/message domains

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
