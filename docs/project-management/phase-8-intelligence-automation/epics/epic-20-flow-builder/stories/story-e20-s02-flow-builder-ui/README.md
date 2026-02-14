# E20-S02: Flow Builder UI

## Description

Build a visual flow editor using ReactFlow where users can create multi-step automation pipelines with trigger nodes, action nodes, and condition nodes. Flows are saved and loaded as JSONB in the database.

## Sprint

SPR-10 (Week 19 Day 2-5)

## Dependencies

E20-S01 (automation CRUD for flow persistence).

## Deliverables

- Flow editor page with ReactFlow node-based canvas
- Trigger nodes (cron, webhook, manual)
- Action nodes (create thread, run task, send notification)
- Condition nodes (if/else based on task output, status, cost)
- Flow save/load with JSONB storage

## Files Modified/Created

- `apps/web/src/app/(workspace)/flows/[flowId]/editor/page.tsx` (new)
- `apps/web/src/components/flows/flow-editor.tsx` (new)
- `apps/web/src/components/flows/nodes/trigger-node.tsx` (new)
- `apps/web/src/components/flows/nodes/action-node.tsx` (new)
- `apps/web/src/components/flows/nodes/condition-node.tsx` (new)
- `apps/web/src/components/flows/flow-toolbar.tsx` (new)
