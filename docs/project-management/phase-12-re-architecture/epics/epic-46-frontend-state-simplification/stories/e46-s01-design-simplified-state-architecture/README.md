# E46-S01 - Design Simplified State Architecture

**Status**: Not Started
**Priority**: HIGH
**Sprint**: SPR-23 (Days 1-2)
**Epic**: [E46 - Frontend State Simplification](../../README.md)

## Goal

Produce a binding architecture document that defines the new state model before any code is written. This document becomes the contract for all subsequent E46 stories.

## Problem Statement

The current frontend state has 6 context providers with overlapping responsibilities, parallel `useState` that duplicates React Query cache, and localStorage scattered across 3 files. Refactoring without a clear target architecture risks creating a different mess. The design must be agreed upon before implementation begins.

## Solution

Write an architecture document that:

1. Maps every piece of current state to its new home (session store vs React Query vs pure local)
2. Defines the Zustand store schema with TypeScript types
3. Specifies how WebSocket events map to React Query cache mutations
4. Defines the migration path (which context to remove first, in what order)

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- Current contexts: `apps/web/src/contexts/workspace-context.tsx`, `project-context.tsx`, `sidebar-context.tsx`
- Current streaming hook: `apps/web/src/hooks/use-thread-stream.ts`
- Current API hooks: `apps/web/src/api/` (26 hooks across domain files)
- Zustand docs: https://zustand.docs.pmnd.rs/
- TanStack Query `setQueryData`: https://tanstack.com/query/latest/docs/framework/react/reference/QueryClient#queryclientsetquerydata

## Risks & Mitigations

| Risk                                                           | Mitigation                                                                |
| -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Over-engineering the session store                             | Keep only navigation/UI state in Zustand — no server data                 |
| Race condition between session store hydration and React Query | Hydrate store from session/API on mount before rendering protected routes |
| Breaking streaming UI during cache-direct migration            | Design streaming cache shape before touching any code                     |
