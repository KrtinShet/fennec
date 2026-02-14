# E15-S03: Flow API Wiring

## Description

Wire all flow-related hooks (`useGetFlows`, `useGetFlowRuns`, `useGetFlowApprovals`) to real API endpoints. Ensure flow CRUD operations, flow run execution, and flow approval actions work end-to-end.

## Sprint

SPR-07 (Week 13 Day 3-4)

## Dependencies

E15-S01 (mock removal groundwork), E03 (API services).

## Deliverables

- Flows can be created, listed, updated, and deleted through the real API
- Flow runs display real execution data
- Flow approvals (approve/reject) work end-to-end
- Flow list and detail pages render correctly with real data

## Files Modified/Created

- `apps/web/src/api/flow.ts`
- `apps/api/src/routes/flow.ts` (verify/update)
- Flow list and detail page components (updated)
