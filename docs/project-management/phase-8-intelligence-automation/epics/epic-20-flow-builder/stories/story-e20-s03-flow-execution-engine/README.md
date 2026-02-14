# E20-S03: Flow Execution Engine

## Description

Create the flow execution engine that traverses the node graph, executes actions, evaluates conditions, and supports human-in-the-loop approval gates. Includes flow run history, logs, and a dry-run mode for testing.

## Sprint

SPR-10 (Week 20 Day 1-3)

## Dependencies

E20-S01 (automation CRUD), E20-S02 (flow builder UI for flow definitions).

## Deliverables

- Flow execution engine that traverses and executes the node graph
- Step-by-step execution with status tracking
- Human-in-the-loop approval gates
- Flow run history and logs
- Dry-run mode for testing flows

## Files Modified/Created

- `apps/api/src/services/flow-engine.ts` (new)
- `apps/api/src/services/flow-step-executor.ts` (new)
- `packages/db/src/schema/flow-run.ts` (new)
- `packages/db/src/schema/flow-approval.ts` (new or updated)
- `apps/web/src/components/flows/flow-run-history.tsx` (new)
- `apps/web/src/components/flows/flow-run-detail.tsx` (new)
