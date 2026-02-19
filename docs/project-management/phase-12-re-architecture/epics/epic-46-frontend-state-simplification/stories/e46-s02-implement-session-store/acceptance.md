# E46-S02 Acceptance Criteria

## Functional Requirements

### 1. Session Store Exists and Exports Correctly

- **Criterion**: `apps/web/src/store/session.ts` exports store and selector hooks
- **Verification**:
  - `import { useCurrentWorkspaceId } from '@/store/session'` resolves
  - `import { useSessionStore } from '@/store'` resolves
  - `pnpm typecheck` passes with no errors in `store/`

### 2. Workspace Slice Works

- **Criterion**: Setting a workspace ID makes `useCurrentWorkspace()` return the correct workspace
- **Verification**:
  - Unit test: call `setCurrentWorkspaceId('ws-123')` → `useCurrentWorkspace()` returns `{ id: 'ws-123', ... }` when React Query has that workspace
  - Unit test: workspace selection auto-defaults to first workspace when none is set

### 3. Project Slice Resets on Workspace Change

- **Criterion**: Changing workspace automatically clears the selected project
- **Verification**:
  - Set workspace A + project P
  - Call `setCurrentWorkspaceId('workspace-B')`
  - `useCurrentProjectId()` returns `null`

### 4. Sidebar Slice Persists to sessionStorage

- **Criterion**: `sidebarCollapsed` survives page refresh within the same browser tab
- **Verification**:
  - Toggle sidebar → collapsed = true
  - Reload page
  - `useSidebarCollapsed()` returns `true`
  - Open new tab → sidebar resets to default (sessionStorage is tab-local)

### 5. Store Holds Only IDs, Not Objects

- **Criterion**: No workspace or project objects stored in Zustand — only string IDs
- **Verification**:
  - Inspect store state in React DevTools
  - `currentWorkspaceId` is `string | null`
  - No `currentWorkspace: { id, name, ... }` in store

## Code Quality Requirements

### 6. TypeScript Strict Mode

- **Criterion**: No TypeScript errors in store files
- **Verification**:
  - `pnpm typecheck` → zero errors in `apps/web/src/store/`
  - No `any` types in store definition

### 7. Tests Pass

- **Criterion**: All store unit tests pass
- **Verification**:
  - `pnpm --filter web test -- store` passes all test cases
  - Coverage for session store > 80%

## Testing Checklist

- [ ] Workspace slice unit tests pass (set, auto-select, derived hook)
- [ ] Project slice unit tests pass (set, reset on workspace change)
- [ ] Active thread slice unit tests pass
- [ ] Sidebar slice unit tests pass (toggle, persist to sessionStorage)
- [ ] TypeScript strict — no errors
- [ ] Store does not import from contexts (no circular deps)
- [ ] `pnpm test` green
