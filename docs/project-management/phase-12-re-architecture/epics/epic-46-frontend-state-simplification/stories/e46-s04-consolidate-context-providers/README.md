# E46-S04 - Consolidate Context Providers

**Status**: Not Started
**Priority**: HIGH
**Sprint**: SPR-24 (Days 2-3)
**Epic**: [E46 - Frontend State Simplification](../../README.md)

## Goal

Remove `workspace-context.tsx`, `project-context.tsx`, and `sidebar-context.tsx` from the app, migrating all their consumers to use the Zustand session store (created in E46-S02) and React Query hooks.

## Problem Statement

After E46-S02 (session store created) and E46-S03 (streaming state moved to cache), the three legacy context providers still exist in parallel. Components still call `useWorkspace()`, `useProject()`, `useSidebar()` — these must be migrated to use `useCurrentWorkspaceId()`, `useCurrentProject()`, `useSidebarCollapsed()` from the session store.

Keeping dead context providers in the tree adds confusion and risks: if a developer adds new workspace state to the old context rather than the store, the migration regresses.

## Solution

One-by-one removal of the three context providers:

1. Remove `sidebar-context.tsx` first (fewest consumers, simplest state)
2. Remove `project-context.tsx` second
3. Remove `workspace-context.tsx` last (most consumers, must go last)

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- `apps/web/src/contexts/workspace-context.tsx` — to be deleted
- `apps/web/src/contexts/project-context.tsx` — to be deleted
- `apps/web/src/contexts/sidebar-context.tsx` — to be deleted
- `apps/web/src/store/session.ts` — new home for all migrated state (E46-S02)
- `apps/web/src/app/(dashboard)/layout.tsx` — likely root of context providers tree

## Risks & Mitigations

| Risk                                                     | Mitigation                                                                                                |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Missing a consumer — runtime crash after context removal | Grep comprehensively for all `useWorkspace`, `useProject`, `useSidebar` usages before deletion            |
| Breaking create-workspace flow in workspace-context.tsx  | Move createWorkspace mutation to a dedicated `useCreateWorkspace` hook in `apps/web/src/api/workspace.ts` |
| Context removal triggers prop-drilling in some component | Ensure session store selectors are accessible anywhere without prop drilling                              |
