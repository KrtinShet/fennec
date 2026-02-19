# E46-S02 Tasks

## T1: Set up Zustand and create store file

- [ ] Install `zustand` and `immer` if not already in `apps/web/package.json`
- [ ] Install `@types/zustand` if needed (check package.json first)
- [ ] Create `apps/web/src/store/` directory
- [ ] Create `apps/web/src/store/session.ts` with initial skeleton:
  ```ts
  import { create } from "zustand";
  import { immer } from "zustand/middleware/immer";
  import { devtools } from "zustand/middleware";
  ```
- [ ] Create `apps/web/src/store/index.ts` that re-exports from `session.ts`

## T2: Implement workspace slice

- [ ] Add `currentWorkspaceId: string | null` field to store state
- [ ] Add `setCurrentWorkspaceId(id: string | null): void` action
- [ ] Create `useCurrentWorkspaceId()` selector hook in `apps/web/src/store/session.ts`
- [ ] Create `useCurrentWorkspace()` derived hook in `apps/web/src/hooks/use-current-workspace.ts`:
  - Reads `currentWorkspaceId` from session store
  - Calls `useGetWorkspaces()` to get workspace list
  - Returns `workspaces.find(w => w.id === currentWorkspaceId) ?? null`
- [ ] Add `setWorkspaceFromList(workspaces: Workspace[]): void` action that auto-selects first workspace if none selected
- [ ] Verify types are strict — no `any` in workspace slice

## T3: Implement project slice

- [ ] Add `currentProjectId: string | null` field to store state
- [ ] Add `setCurrentProjectId(id: string | null): void` action
- [ ] Add `clearProject(): void` action (called when workspace changes)
- [ ] Create `useCurrentProjectId()` selector hook
- [ ] Create `useCurrentProject()` derived hook in `apps/web/src/hooks/use-current-project.ts`:
  - Reads `currentWorkspaceId` and `currentProjectId` from store
  - Calls `useGetProjects(workspaceId)` to get project list
  - Returns `projects.find(p => p.id === currentProjectId) ?? null`
- [ ] Ensure `setCurrentWorkspaceId` resets `currentProjectId` to `null`

## T4: Implement active thread slice

- [ ] Add `activeThreadId: string | null` field to store state
- [ ] Add `setActiveThreadId(id: string | null): void` action
- [ ] Create `useActiveThreadId()` selector hook
- [ ] Add route-sync: in `apps/web/src/app/(dashboard)/layout.tsx`, read thread ID from URL and sync to store on navigation

## T5: Implement sidebar slice

- [ ] Add `sidebarCollapsed: boolean` field to store state (default: `false`)
- [ ] Add `toggleSidebar(): void` action
- [ ] Add `setSidebarCollapsed(value: boolean): void` action
- [ ] Create `useSidebarCollapsed()` selector hook
- [ ] Add session-local persistence via `sessionStorage` (temporary — replaced in E46-S05 by server sync)
- [ ] Add Zustand `persist` middleware scoped to `sidebarCollapsed` field using `sessionStorage`

## T6: Write unit tests for session store

- [ ] Create `apps/web/src/__tests__/store/session.test.ts`
- [ ] Test workspace slice: `setCurrentWorkspaceId`, `setWorkspaceFromList`, auto-select behavior
- [ ] Test project slice: `setCurrentProjectId`, reset on workspace change
- [ ] Test active thread slice: `setActiveThreadId`
- [ ] Test sidebar slice: `toggleSidebar`, `setSidebarCollapsed`, persistence
- [ ] Test derived hooks: `useCurrentWorkspace` returns correct object from React Query data
- [ ] All tests pass via `pnpm --filter web test`
