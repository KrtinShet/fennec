# E35-S02 Tasks

## T1: Fix 10 locations using `workspaces[0]` anti-pattern

- [ ] Fix `apps/web/src/app/(dashboard)/tasks/page.tsx:166`
  - [ ] Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace()`
  - [ ] Update references to use `currentWorkspace` instead of array access

- [ ] Fix `apps/web/src/app/(dashboard)/sprints/page.tsx:939`
  - [ ] Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace()`
  - [ ] Ensure sprint queries scoped to correct workspace

- [ ] Fix `apps/web/src/app/(dashboard)/tasks/[taskId]/page.tsx:96`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/app/(dashboard)/chat/page.tsx:227`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/app/(dashboard)/sprints/new/page.tsx:91`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/app/(dashboard)/chat/[threadId]/page.tsx:341`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/components/chat/sprint-action-card.tsx:28`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/components/chat/task-action-card.tsx:56`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/components/chat/task-proposal-card.tsx:258`
  - [ ] Replace anti-pattern with context-based workspace

- [ ] Fix `apps/web/src/components/common/command-bar.tsx:182`
  - [ ] Replace anti-pattern with context-based workspace

## T2: Replace `useGetWorkspaces()` + `workspaces[0]` with `useWorkspace().currentWorkspace`

- [ ] Update `apps/web/src/contexts/workspace-context.tsx` to ensure it exports `currentWorkspace`
- [ ] Verify `useWorkspace()` hook exists and is properly typed
- [ ] For each of the 10 locations:
  - [ ] Remove `useGetWorkspaces()` call (or remove if no longer needed)
  - [ ] Add/ensure `useWorkspace()` call
  - [ ] Replace all references to `workspaces[0]` with `currentWorkspace`
  - [ ] Update TypeScript types as needed
  - [ ] Test that component still renders correctly

## T3: Fix `workspace-context.tsx` `createWorkspace` to include the `type` parameter

- [ ] Review `createWorkspace` function in `apps/web/src/contexts/workspace-context.tsx`
- [ ] Check API route in `apps/api/src/routes/workspaces.ts` to understand expected parameters
- [ ] Add `type` parameter to the API call in `createWorkspace`
- [ ] Ensure the `type` is properly passed from the calling component
- [ ] Add test to verify `type` is included in POST body
- [ ] Update TypeScript types if needed

## T4: Verify multi-workspace switching works

- [ ] Create integration test:
  - [ ] Set up user with 2+ workspaces
  - [ ] Load dashboard
  - [ ] Switch workspaces in UI (workspace switcher or context)
  - [ ] Verify all 10 locations use the new workspace
  - [ ] Verify tasks/sprints/threads appear for the new workspace
- [ ] Manual test:
  - [ ] Create multiple test workspaces
  - [ ] Switch between them using UI controls
  - [ ] Verify pages show correct workspace data
  - [ ] Check browser console for errors

## Acceptance Criteria

All tasks completed with:

- All 10 locations updated to use `useWorkspace().currentWorkspace`
- No remaining `workspaces[0]` references in codebase
- Workspace type parameter included in creation API calls
- Multi-workspace switching works correctly
- All tests passing
- No TypeScript errors
