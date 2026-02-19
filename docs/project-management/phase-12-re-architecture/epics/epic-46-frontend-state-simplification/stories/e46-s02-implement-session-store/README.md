# E46-S02 - Implement Session Store

**Status**: Not Started
**Priority**: HIGH
**Sprint**: SPR-23 (Days 3-5)
**Epic**: [E46 - Frontend State Simplification](../../README.md)

## Goal

Create the Zustand session store that will replace workspace, project, and sidebar context providers. The store must be functional and tested before context providers are removed in E46-S04.

## Problem Statement

Workspace selection is currently managed by `workspace-context.tsx` which stores `currentWorkspace` (full object) in component state and persists workspace ID to `localStorage`. Project context does the same for project selection. Sidebar context persists `collapsed` state to `localStorage.getItem('fennec-sidebar-collapsed')`.

This means:

- Workspace/project objects are stored twice: React Query cache AND context state
- localStorage state diverges between browser tabs
- Adding a new piece of navigation state requires a new context provider

## Solution

Create `apps/web/src/store/session.ts` — a Zustand store with slices for workspace, project, active thread, and sidebar. The store holds only IDs (not full objects). Components derive full objects via React Query using the IDs from the store.

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- `apps/web/src/contexts/workspace-context.tsx` — current workspace state to migrate
- `apps/web/src/contexts/project-context.tsx` — current project state to migrate
- `apps/web/src/contexts/sidebar-context.tsx` — current sidebar state to migrate
- `apps/web/src/api/workspace.ts` — workspace React Query hooks (will be the data source)
- `apps/web/src/api/project.ts` — project React Query hooks

## Risks & Mitigations

| Risk                                                                   | Mitigation                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Hydration order: store initializes before React Query has fetched data | Guard derived hooks with loading states; render skeleton until both store + query are ready |
| Store resets on page refresh (pre-server-sync)                         | E46-S05 adds server sync; until then, use sessionStorage as temporary fallback              |
| Circular imports between store and API hooks                           | Store holds only IDs — API hooks are consumed in components, not in store                   |
