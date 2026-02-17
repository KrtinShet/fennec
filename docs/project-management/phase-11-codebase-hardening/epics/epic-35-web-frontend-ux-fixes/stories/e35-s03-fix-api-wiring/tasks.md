# E35-S03 Tasks

## T1: Fix useCreateTask to include `model` and `agentHarness` parameters

- [ ] Review `apps/web/src/api/task.ts:86-100` current implementation
- [ ] Check `apps/api/src/routes/tasks.ts` POST /tasks endpoint to understand expected parameters
- [ ] Update `useCreateTask` mutation to accept `model` and `agentHarness` in options
- [ ] Include `model` and `agentHarness` in the POST body
- [ ] Update TypeScript types for task creation payload
- [ ] Verify backward compatibility (existing code that doesn't provide these params still works)
- [ ] Test task creation with all parameters included
- [ ] Verify API receives and stores both `model` and `agentHarness`

## T2: Fix flows save by wiring up `useCreateFlow` mutation

- [ ] Review `apps/web/src/app/(dashboard)/flows/new/page.tsx:230` current implementation
- [ ] Check if `useCreateFlow` hook exists in `apps/web/src/api/flow.ts`
- [ ] If not, create `useCreateFlow` mutation hook:
  - [ ] Define POST endpoint to `/api/flows`
  - [ ] Include all required flow parameters in body
  - [ ] Properly type request and response
- [ ] Update `flows/new/page.tsx` to call `useCreateFlow` mutation before navigating
- [ ] Handle mutation loading/error states
- [ ] Show success message or error toast to user
- [ ] Only navigate after successful API response
- [ ] Test flow creation via UI:
  - [ ] Create flow with all fields
  - [ ] Verify flow appears in database
  - [ ] Verify flow can be loaded/edited after creation

## T3: Fix task-detail-sheet API paths

- [ ] Review current API calls in `apps/web/src/components/tasks/task-detail-sheet.tsx:95,119`
- [ ] Identify which API endpoints are being called
- [ ] Add `/api/` prefix to all paths
- [ ] Add project ID scoping to paths (if applicable to endpoint design)
- [ ] Check corresponding API routes in `apps/api/src/routes/` to verify correct paths
- [ ] Update TypeScript types if paths have changed
- [ ] Test task detail operations:
  - [ ] Open task detail sheet
  - [ ] Verify task data loads without 404 errors
  - [ ] Test any update operations (if edit functionality exists)
  - [ ] Verify changes persist to API

## T4: Fix link-project-dialog API paths

- [ ] Review current API calls in `apps/web/src/components/workspace/link-project-dialog.tsx:44,79`
- [ ] Identify which API endpoints are being called
- [ ] Add `/api/` prefix to all paths
- [ ] Check corresponding API routes in `apps/api/src/routes/` to verify correct paths
- [ ] Update TypeScript types if paths have changed
- [ ] Test project linking:
  - [ ] Open link project dialog
  - [ ] Select a project to link
  - [ ] Verify link succeeds without 404 errors
  - [ ] Verify linked project appears in workspace
  - [ ] Test unlinking if applicable

## T5: Add tests for each fix

- [ ] Create/update `apps/web/src/api/__tests__/task.test.ts`:
  - [ ] Test `useCreateTask` includes model and agentHarness in POST body
  - [ ] Test backward compatibility if params are optional
  - [ ] Test error handling on API failure

- [ ] Create/update `apps/web/src/api/__tests__/flow.test.ts`:
  - [ ] Test `useCreateFlow` mutation POSTs to correct endpoint
  - [ ] Test error handling if creation fails

- [ ] Create `apps/web/src/components/tasks/__tests__/task-detail-sheet.test.ts`:
  - [ ] Test task detail sheet uses correct API paths
  - [ ] Mock API responses and verify paths match
  - [ ] Test loading and error states

- [ ] Create `apps/web/src/components/workspace/__tests__/link-project-dialog.test.ts`:
  - [ ] Test link project dialog uses correct API paths
  - [ ] Mock API responses and verify paths match
  - [ ] Test success and error states

## Acceptance Criteria

All tasks completed with:

- Task creation includes model and agentHarness parameters
- Flow creation persists to API before navigation
- Task detail sheet uses correct `/api/` paths
- Link project dialog uses correct `/api/` paths
- All new tests passing
- No 404 errors in browser console for these operations
- TypeScript strict mode passes
