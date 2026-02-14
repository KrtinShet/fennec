# E15-S03: Tasks

## T1: Wire flow.ts hooks to real API (flows, flow runs, flow approvals)

- [ ] Update `useGetFlows` to call `/api/workspaces/:workspaceId/flows`
- [ ] Update `useGetFlowRuns` to call `/api/flows/:flowId/runs`
- [ ] Update `useGetFlowApprovals` to call `/api/flows/:flowId/approvals`
- [ ] Remove all mock data fallback logic from `flow.ts`
- [ ] Ensure hooks follow the standard `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern

## T2: Ensure flow CRUD operations work end-to-end

- [ ] Wire `useCreateFlow` mutation to `POST /api/workspaces/:workspaceId/flows`
- [ ] Wire `useUpdateFlow` mutation to `PATCH /api/flows/:flowId`
- [ ] Wire `useDeleteFlow` mutation to `DELETE /api/flows/:flowId`
- [ ] Add optimistic updates for create/update/delete operations
- [ ] Invalidate flow list query cache on mutation success

## T3: Add flow approval actions (approve/reject)

- [ ] Wire `useApproveFlow` mutation to `POST /api/flow-approvals/:approvalId/approve`
- [ ] Wire `useRejectFlow` mutation to `POST /api/flow-approvals/:approvalId/reject`
- [ ] Show approval/rejection status in flow run detail view
- [ ] Add toast notification on approval/rejection success

## T4: Update flow list and detail pages

- [ ] Verify flow list page renders correctly with real data
- [ ] Verify flow detail page renders run history with real data
- [ ] Verify flow approval cards render pending approvals correctly
- [ ] Ensure loading and error states display correctly on all flow pages
