# E35-S03 Acceptance Criteria

## Functional Requirements

### 1. Task Creation Sends All Parameters

- **Criterion**: Task creation includes `model` and `agentHarness` in the API request body
- **Verification**:
  - Open browser DevTools → Network tab
  - Create a task via UI
  - Find POST request to `/api/tasks` or `/api/*/tasks`
  - Inspect request body: should include `model` and `agentHarness` fields
  - Verify values match what was selected/entered in UI

### 2. Flow Creation Persists to API

- **Criterion**: When creating a flow, data is saved to the API before navigation
- **Verification**:
  - Navigate to flows/new page
  - Fill in flow details
  - Click "Save" or similar button
  - Wait for API request to complete (observe Network tab)
  - Verify successful POST to `/api/flows` or similar
  - Navigate to flows list and verify new flow appears
  - Refresh page and verify flow persists

### 3. Task Detail Sheet Uses Correct API Paths

- **Criterion**: Task detail sheet API calls use proper `/api/` prefixed paths without 404 errors
- **Verification**:
  - Open a task detail sheet
  - Check browser Network tab for any 404 errors
  - Verify all API calls are to paths like `/api/projects/*/tasks/*`
  - If editing task details, verify updates work without errors
  - Refresh task detail sheet and verify data loads correctly

### 4. Link Project Dialog Uses Correct API Paths

- **Criterion**: Link project dialog API calls use proper `/api/` prefixed paths without 404 errors
- **Verification**:
  - Open workspace settings/dashboard
  - Open "Link Project" or similar dialog
  - Check browser Network tab
  - Verify all API calls use `/api/` prefix
  - Complete a project link operation
  - Verify linked project appears in workspace
  - No 404 errors in console

## Code Quality Requirements

### 5. Tests All Passing

- **Criterion**: All new tests for API wiring pass; no regressions in existing tests
- **Verification**:
  - Run `pnpm --filter web test` → all pass
  - Specifically run new test files:
    - `task.test.ts` (or update existing)
    - `flow.test.ts` (or update existing)
    - `task-detail-sheet.test.ts`
    - `link-project-dialog.test.ts`
  - Coverage for modified hooks/components > 80%

### 6. TypeScript Types Correct

- **Criterion**: All TypeScript types properly reflect new parameters and API contracts
- **Verification**:
  - Run `pnpm typecheck` → no errors
  - All mutation hooks properly typed with request/response types
  - No `any` types used for new parameters

### 7. No Unused Code

- **Criterion**: Old API paths or unused parameters removed; codebase is clean
- **Verification**:
  - Review each modified file for dead code
  - Run ESLint: `pnpm lint --filter web` → no unused variable warnings
  - Grep for old API paths → should only appear in tests/comments if at all

## Integration Requirements

### 8. Backward Compatibility

- **Criterion**: Existing code and workflows continue to work after changes
- **Verification**:
  - If task creation parameters were optional before, they remain optional
  - Flows created via API before change still load/work
  - Task detail operations on existing tasks work
  - Project linking for existing links works

### 9. Error Handling

- **Criterion**: All API operations have proper error handling and user feedback
- **Verification**:
  - Try task creation with invalid parameters → see error message
  - Try flow creation with network offline → see error message
  - Try project linking with insufficient permissions → see error message
  - Browser console shows helpful error logs (not just raw 404)

### 10. API Contract Matches Backend

- **Criterion**: Frontend API calls match backend endpoint expectations
- **Verification**:
  - Compare frontend request payloads against backend route handlers in `apps/api/src/routes/`
  - All required fields present in requests
  - All field types match backend expectations (string, number, boolean, etc.)
  - Optional fields properly omitted or included as needed

## Performance Requirements

### 11. No Performance Regression

- **Criterion**: API operations complete within expected time
- **Verification**:
  - Task creation takes < 2 seconds
  - Flow creation takes < 2 seconds
  - Task detail loads take < 1 second
  - Project linking takes < 2 seconds

## Testing Checklist

- [ ] Unit test for useCreateTask with model and agentHarness passes
- [ ] Unit test for useCreateFlow passes
- [ ] Component test for task-detail-sheet API paths passes
- [ ] Component test for link-project-dialog API paths passes
- [ ] Manual test: Create task with model and agentHarness, verify in database
- [ ] Manual test: Create flow and verify it persists
- [ ] Manual test: Open task detail sheet, no 404 errors
- [ ] Manual test: Link project, no 404 errors
- [ ] Browser console clean (no 404 errors for these operations)
- [ ] TypeScript strict mode: no errors
- [ ] ESLint: no errors

## Sign-Off

- [ ] Code review passed
- [ ] All tests passing
- [ ] All API operations working without 404 errors
- [ ] Manual QA completed on task creation, flow creation, task detail, and project linking
- [ ] Backend team confirms API contracts match implementation
