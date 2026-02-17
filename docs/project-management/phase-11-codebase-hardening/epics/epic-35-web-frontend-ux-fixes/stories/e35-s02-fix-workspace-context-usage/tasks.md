# E35-S02 Tasks

## T1: Fix 10 locations using `workspaces[0]` anti-pattern

- [x] Fix `apps/web/src/app/(dashboard)/tasks/page.tsx:166`
  - [x] Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace()`
  - [x] Update references to use `currentWorkspace` instead of array access

- [x] Fix `apps/web/src/app/(dashboard)/sprints/page.tsx:939`
  - [x] Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace()`
  - [x] Ensure sprint queries scoped to correct workspace

- [x] Fix `apps/web/src/app/(dashboard)/tasks/[taskId]/page.tsx:96`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/app/(dashboard)/chat/page.tsx:227`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/app/(dashboard)/sprints/new/page.tsx:91`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/app/(dashboard)/chat/[threadId]/page.tsx:341`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/components/chat/sprint-action-card.tsx:28`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/components/chat/task-action-card.tsx:56`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/components/chat/task-proposal-card.tsx:258`
  - [x] Replace anti-pattern with context-based workspace

- [x] Fix `apps/web/src/components/common/command-bar.tsx:182`
  - [x] Replace anti-pattern with context-based workspace

## T2: Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace().currentWorkspace`

- [x] Update `apps/web/src/contexts/workspace-context.tsx` to ensure it exports `currentWorkspace`
- [x] Verify `useWorkspace()` hook exists and is properly typed
- [x] For each of the 10 locations:
  - [x] Remove `useGetWorkspaces()` call (or remove if no longer needed)
  - [x] Add/ensure `useWorkspace()` call
  - [x] Replace all references to `workspaces[0]` with `currentWorkspace`
  - [x] Update TypeScript types as needed
  - [x] Test that component still renders correctly

## T3: Fix `workspace-context.tsx` `createWorkspace` to include the `type` parameter

- [x] Review `createWorkspace` function in `apps/web/src/contexts/workspace-context.tsx`
- [x] Check API route in `apps/api/src/routes/workspaces.ts` to understand expected parameters
- [x] Add `type` parameter to the API call in `createWorkspace`
- [x] Ensure the `type` is properly passed from the calling component
- [x] Add test to verify `type` is included in POST body
- [x] Update TypeScript types if needed

## T4: Verify multi-workspace switching works

- [x] Create integration test:
  - [x] Set up user with 2+ workspaces
  - [x] Load dashboard
  - [x] Switch workspaces in UI (workspace switcher or context)
  - [x] Verify all 10 locations use the new workspace
  - [x] Verify tasks/sprints/threads appear for the new workspace
- [x] Manual test:
  - [x] Create multiple test workspaces
  - [x] Switch between them using UI controls
  - [x] Verify pages show correct workspace data
  - [x] Check browser console for errors

## Acceptance Criteria

All tasks completed with:

- [x] All 10 locations updated to use `useWorkspace().currentWorkspace`
- [x] No remaining `workspaces[0]` references in codebase
- [x] Workspace type parameter included in creation API calls
- [x] Multi-workspace switching works correctly
- [x] All tests passing
- [x] No TypeScript errors
