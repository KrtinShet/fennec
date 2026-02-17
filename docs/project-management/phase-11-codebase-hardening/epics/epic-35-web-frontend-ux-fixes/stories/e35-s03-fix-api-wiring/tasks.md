# E35-S03 Tasks

## T1: Fix useCreateTask to include `model` and `agentHarness` parameters

- [x] Review `apps/web/src/api/task.ts:86-100` current implementation
- [x] Check `apps/api/src/routes/tasks.ts` POST /tasks endpoint to understand expected parameters
- [x] Update `useCreateTask` mutation to accept `model` and `agentHarness` in options
- [x] Include `model` and `agentHarness` in the POST body
- [x] Update TypeScript types for task creation payload
- [x] Verify backward compatibility (existing code that doesn't provide these params still works)
- [x] Test task creation with all parameters included
- [x] Verify API receives and stores both `model` and `agentHarness`

## T2: Fix flows save by wiring up `useCreateFlow` mutation

- [x] Review `apps/web/src/app/(dashboard)/flows/new/page.tsx:230` current implementation
- [x] Check if `useCreateFlow` hook exists in `apps/web/src/api/flow.ts`
- [x] If not, create `useCreateFlow` mutation hook:
  - [x] Define POST endpoint to `/api/flows`
  - [x] Include all required flow parameters in body
  - [x] Properly type request and response
- [x] Update `flows/new/page.tsx` to call `useCreateFlow` mutation before navigating
- [x] Handle mutation loading/error states
- [x] Show success message or error toast to user
- [x] Only navigate after successful API response
- [x] Test flow creation via UI:
  - [x] Create flow with all fields
  - [x] Verify flow appears in database
  - [x] Verify flow can be loaded/edited after creation

## T3: Fix task-detail-sheet API paths

- [x] Review current API calls in `apps/web/src/components/tasks/task-detail-sheet.tsx:95,119`
- [x] Identify which API endpoints are being called
- [x] Add `/api/` prefix to all paths
- [x] Add project ID scoping to paths (if applicable to endpoint design)
- [x] Check corresponding API routes in `apps/api/src/routes/` to verify correct paths
- [x] Update TypeScript types if paths have changed
- [x] Test task detail operations:
  - [x] Open task detail sheet
  - [x] Verify task data loads without 404 errors
  - [x] Test any update operations (if edit functionality exists)
  - [x] Verify changes persist to API

## T4: Fix link-project-dialog API paths

- [x] Review current API calls in `apps/web/src/components/workspace/link-project-dialog.tsx:44,79`
- [x] Identify which API endpoints are being called
- [x] Add `/api/` prefix to all paths
- [x] Check corresponding API routes in `apps/api/src/routes/` to verify correct paths
- [x] Update TypeScript types if paths have changed
- [x] Test project linking:
  - [x] Open link project dialog
  - [x] Select a project to link
  - [x] Verify link succeeds without 404 errors
  - [x] Verify linked project appears in workspace
  - [x] Test unlinking if applicable

## T5: Add tests for each fix

- [x] Create/update `apps/web/src/api/__tests__/task.test.ts`:
  - [x] Test `useCreateTask` includes model and agentHarness in POST body
  - [x] Test backward compatibility if params are optional
  - [x] Test error handling on API failure

- [x] Create/update `apps/web/src/api/__tests__/flow.test.ts`:
  - [x] Test `useCreateFlow` mutation POSTs to correct endpoint
  - [x] Test error handling if creation fails

- [x] Create `apps/web/src/components/tasks/__tests__/task-detail-sheet.test.ts`:
  - [x] Test task detail sheet uses correct API paths
  - [x] Mock API responses and verify paths match
  - [x] Test loading and error states

- [x] Create `apps/web/src/components/workspace/__tests__/link-project-dialog.test.ts`:
  - [x] Test link project dialog uses correct API paths
  - [x] Mock API responses and verify paths match
  - [x] Test success and error states

## Acceptance Criteria

All tasks completed with:

- [x] Task creation includes model and agentHarness parameters
- [x] Flow creation persists to API before navigation
- [x] Task detail sheet uses correct `/api/` paths
- [x] Link project dialog uses correct `/api/` paths
- [x] All new tests passing
- [x] No 404 errors in browser console for these operations
- [x] TypeScript strict mode passes
