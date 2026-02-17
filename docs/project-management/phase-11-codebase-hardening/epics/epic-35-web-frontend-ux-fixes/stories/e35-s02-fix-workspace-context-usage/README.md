# E35-S02 - Fix Workspace Context Usage

**Status**: In Progress
**Priority**: HIGH
**Week**: 35 (Days 3-4)
**Epic**: [E35 - Web Frontend UX Fixes](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/README.md)

## Goal

Replace all `workspaces[0]` anti-pattern with proper workspace context. Currently, 10 locations across the codebase use `useGetWorkspaces()` and directly access `workspaces[0]`, assuming the first workspace is the current workspace. This breaks multi-workspace support and prevents proper workspace switching.

## Problem Statement

The anti-pattern is used in these 10 locations:

1. `apps/web/src/app/(dashboard)/tasks/page.tsx:166`
2. `apps/web/src/app/(dashboard)/sprints/page.tsx:939`
3. `apps/web/src/app/(dashboard)/tasks/[taskId]/page.tsx:96`
4. `apps/web/src/app/(dashboard)/chat/page.tsx:227`
5. `apps/web/src/app/(dashboard)/sprints/new/page.tsx:91`
6. `apps/web/src/app/(dashboard)/chat/[threadId]/page.tsx:341`
7. `apps/web/src/components/chat/sprint-action-card.tsx:28`
8. `apps/web/src/components/chat/task-action-card.tsx:56`
9. `apps/web/src/components/chat/task-proposal-card.tsx:258`
10. `apps/web/src/components/common/command-bar.tsx:182`

**Issues**:

- Breaks multi-workspace support (always uses first workspace)
- Prevents proper workspace switching (selected workspace ignored)
- Inconsistent with codebase patterns (other code uses `useWorkspace()`)
- Hard to test (requires mocking multiple workspaces)
- Fragile (breaks if workspaces array is empty)

## Solution

1. Use `useWorkspace().currentWorkspace` instead of `useGetWorkspaces()` and `workspaces[0]`
2. Ensure `workspace-context.tsx` properly implements workspace switching
3. Fix `createWorkspace` to include the `type` parameter
4. Verify multi-workspace switching works end-to-end

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- Workspace context: `apps/web/src/contexts/workspace-context.tsx`
- Workspace hooks: `apps/web/src/api/workspace.ts`
- Task context pattern: `apps/web/src/contexts/task-context.tsx` (example of proper context usage)

## Risks & Mitigations

| Risk                                  | Mitigation                                                 |
| ------------------------------------- | ---------------------------------------------------------- |
| Missing `currentWorkspace` in context | Verify context implementation before refactoring locations |
| Workspace not switching after fix     | Add integration tests for workspace switching              |
| Type parameter not saved              | Test workspace creation with type and verify in database   |
