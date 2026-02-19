# E46-S04 Acceptance Criteria

## Functional Requirements

### 1. Three Context Providers Removed

- **Criterion**: `workspace-context.tsx`, `project-context.tsx`, `sidebar-context.tsx` deleted from codebase
- **Verification**:
  - `ls apps/web/src/contexts/` → only `query-provider.tsx`, `websocket-context.tsx`, `notification-context.tsx` remain
  - No imports of deleted files anywhere in codebase

### 2. All useWorkspace Calls Replaced

- **Criterion**: Zero references to `useWorkspace()` remain in `apps/web/src/`
- **Verification**:
  - `grep -r 'useWorkspace' apps/web/src/` → zero results
  - All callers now use `useCurrentWorkspace()` from store or `useGetWorkspaces()` from React Query

### 3. All useProject Calls Replaced

- **Criterion**: Zero references to `useProject()` remain
- **Verification**:
  - `grep -r 'useProject(' apps/web/src/` → zero results (note: `useGetProjects` is fine)

### 4. All useSidebar Calls Replaced

- **Criterion**: Zero references to `useSidebar()` remain
- **Verification**:
  - `grep -r 'useSidebar' apps/web/src/` → zero results

### 5. Dashboard Functions Correctly

- **Criterion**: Full dashboard flow works: login → workspace → project → threads → agent task
- **Verification**:
  - Load app in browser
  - Workspace selection visible and functional
  - Project switcher works
  - Sidebar toggles and state persists on reload
  - Thread list loads
  - Starting an agent task shows streaming output

### 6. No localStorage References for Removed State

- **Criterion**: localStorage keys `fennec-workspace-id`, `fennec-project-id-*`, `fennec-sidebar-collapsed` no longer written by removed contexts
- **Verification**:
  - Grep for `fennec-workspace-id` → zero results
  - Grep for `fennec-project-id` → zero results
  - Grep for `fennec-sidebar-collapsed` → zero results (sessionStorage via store is OK)

## Code Quality Requirements

### 7. Provider Tree Reduced to 3

- **Criterion**: `apps/web/src/app/(dashboard)/layout.tsx` wraps children with only 3 providers
- **Verification**:
  - Read layout file — `QueryProvider`, `WebSocketProvider`, `NotificationProvider` only

### 8. TypeScript Strict — No Errors

- **Criterion**: `pnpm typecheck` passes with zero errors
- **Verification**:
  - Run `pnpm typecheck` → exit code 0

## Testing Checklist

- [ ] `sidebar-context.tsx` deleted
- [ ] `project-context.tsx` deleted
- [ ] `workspace-context.tsx` deleted
- [ ] Zero `useWorkspace`, `useProject`, `useSidebar` calls remain
- [ ] Dashboard loads and all features work
- [ ] No localStorage writes for removed state
- [ ] `pnpm typecheck` clean
- [ ] `pnpm build` clean
- [ ] `pnpm test` green
