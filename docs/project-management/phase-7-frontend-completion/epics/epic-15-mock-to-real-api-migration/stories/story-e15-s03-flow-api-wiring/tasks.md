# E15-S03: Tasks

## T1: Wire flow.ts hooks to real API (flows, flow runs, flow approvals)

- [x] `useGetFlows` calls `/api/projects/:projectId/flows` + `/api/flow-templates` via `apiClient`
- [x] `useGetFlowRuns` calls `/api/flows/:flowId/runs` via `apiClient`
- [x] `useGetFlowApprovals` calls `/api/projects/:projectId/flow-approvals` via `apiClient`
- [x] No mock data fallback logic in `flow.ts`
- [x] Hooks follow standard `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern

## T2: Ensure flow CRUD operations work end-to-end

- [x] `useCreateFlow` mutation wired to `POST /api/projects/:projectId/flows`
- [x] `useUpdateFlow` mutation wired to `PUT /api/flows/:flowId`
- [x] `useDeleteFlow` mutation wired to `DELETE /api/flows/:flowId`
- [x] Query cache invalidation on mutation success (`queryKey: ["flows"]`)
- [x] `useTriggerFlow` mutation wired to `POST /api/flows/:flowId/trigger`

## T3: Add flow approval actions (approve/reject)

- [x] `useApproveFlow` mutation wired to `POST /api/flow-approvals/:runId/approve`
- [x] `useRejectFlow` mutation wired to `POST /api/flow-approvals/:runId/reject` with optional comment
- [x] Both mutations invalidate `["flows"]` and `["flow-approvals"]` query caches

## T4: Update flow list and detail pages

- [x] Flow hooks return real data via `apiClient` — no mock dependencies
- [x] Loading and error states provided by all hooks
- [x] `useGetFlow` provides single flow detail via `/api/flows/:flowId`
