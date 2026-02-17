# E35-S02 Acceptance Criteria

## Functional Requirements

### 1. No `workspaces[0]` References

- **Criterion**: Zero occurrences of the `workspaces[0]` anti-pattern in production code
- **Verification**:
  - Run: `grep -r "workspaces\[0\]" apps/web/src --include="*.ts" --include="*.tsx"` → no results
  - Run: `grep -r "workspaces\.0" apps/web/src --include="*.ts" --include="*.tsx"` → no results (alternate syntax)

### 2. All 10 Locations Use `useWorkspace()` Context

- **Criterion**: All 10 identified locations use `useWorkspace().currentWorkspace` instead of `useGetWorkspaces()`
- **Verification**:
  - Manually review each of the 10 files:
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
  - Each file should use `useWorkspace()` and access `currentWorkspace` property

### 3. Workspace Type Parameter Included in Creation

- **Criterion**: `createWorkspace` API call includes the `type` parameter in request body
- **Verification**:
  - Review `apps/web/src/contexts/workspace-context.tsx` → `createWorkspace` function
  - Verify POST body includes `type` field
  - Test workspace creation with mock API → verify payload includes type

### 4. Multi-Workspace Switching Works

- **Criterion**: Users can switch between multiple workspaces, and all UI reflects the correct workspace
- **Verification**:
  - Create test user with 2+ workspaces
  - Load dashboard
  - Use workspace switcher to switch workspaces
  - Verify all 10 locations show data from the selected workspace
  - Switch again and verify all data updates

### 5. No Breaking Changes

- **Criterion**: All previously working features continue to work
- **Verification**:
  - Tasks page loads and displays tasks from current workspace
  - Sprints page loads and displays sprints from current workspace
  - Chat/threads load in correct workspace context
  - Task detail page shows correct workspace data
  - New sprint/task creation uses correct workspace
  - Command bar actions use correct workspace context

## Code Quality Requirements

### 6. TypeScript Types Correct

- **Criterion**: All TypeScript types properly reflect workspace context model
- **Verification**:
  - Run `pnpm typecheck` → no errors in `apps/web`
  - All `useWorkspace()` usages have correct return type
  - No `currentWorkspace` null-checking issues if properly guaranteed non-null

### 7. Tests All Passing

- **Criterion**: All existing and new tests pass
- **Verification**:
  - Run `pnpm --filter web test` → all pass
  - Integration tests for multi-workspace switching added and passing
  - No skipped tests (no `.skip` in test files)

### 8. No Unused Imports/Functions

- **Criterion**: Removing `useGetWorkspaces()` from 10 locations should not leave dangling imports
- **Verification**:
  - Review each file for removed imports of `useGetWorkspaces`
  - Run ESLint: `pnpm lint --filter web` → no "unused variable" errors

## Integration Requirements

### 9. Workspace Context Properly Initialized

- **Criterion**: `WorkspaceProvider` is properly initialized at app root and all required data is loaded
- **Verification**:
  - Check `apps/web/src/contexts/index.tsx` or layout file
  - Verify `WorkspaceProvider` wraps the entire app
  - Verify workspace list is fetched on mount
  - Verify default/first workspace is set as `currentWorkspace`

### 10. API Contract Matches Implementation

- **Criterion**: API endpoints expected by workspace context are correctly implemented
- **Verification**:
  - Check `apps/web/src/api/workspace.ts` hooks
  - Verify corresponding routes in `apps/api/src/routes/workspaces.ts`
  - Test workspace creation via API → verify type is saved
  - Test workspace switching via API → verify currentWorkspace updates

## Testing Checklist

- [ ] All unit tests pass
- [ ] Integration test for multi-workspace switching passes
- [ ] Manual test: Create 2 workspaces, switch between them, verify data updates
- [ ] Manual test: Each of the 10 locations shows correct workspace data after switch
- [ ] Manual test: Create new workspace with type parameter, verify it's saved
- [ ] TypeScript strict mode: no errors
- [ ] ESLint: no unused variables or imports
- [ ] Grep check: no `workspaces[0]` in codebase
- [ ] Browser console clean: no workspace-related errors

## Sign-Off

- [ ] Code review passed
- [ ] All tests passing
- [ ] Multi-workspace switching validated on desktop
- [ ] Multi-workspace switching validated on mobile (if applicable)
- [ ] Workspace type parameter working correctly
