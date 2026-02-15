# E20-S03: Tasks

## T1: Create flow execution engine -- traverse node graph, execute actions

- [x] Create `flow-engine.ts` with `executeFlow(flowId, triggeredBy)` entry point
- [x] Parse the flow definition (nodes + edges) into an executable graph
- [x] Start from the trigger node and follow edges to execute subsequent nodes
- [x] For action nodes: dispatch the configured action (create thread, run task, etc.)
- [x] For condition nodes: evaluate the condition and follow the true/false branch
- [x] Handle errors at any node gracefully (mark step as failed, continue or abort based on config)

## T2: Implement step-by-step execution with status tracking

- [x] Create `flow_run` schema: `id`, `flowId`, `status` (running/completed/failed/paused), `triggeredBy`, `startedAt`, `completedAt`
- [x] Create `flow_run_step` schema: `id`, `flowRunId`, `nodeId`, `status` (pending/running/completed/failed/skipped), `input`, `output`, `startedAt`, `completedAt`
- [x] Update step status as each node executes
- [x] Emit WebSocket events for step status changes (for real-time UI updates)
- [x] Calculate total flow run duration from step timestamps

## T3: Implement human-in-the-loop approval gates (flow_approval table)

- [x] Create a special "approval gate" node type in the flow definition
- [x] When execution reaches an approval gate, pause the flow run (status: `paused`)
- [x] Create a `flow_approval` record: `id`, `flowRunId`, `stepId`, `status` (pending/approved/rejected), `requestedAt`, `resolvedAt`, `resolvedBy`
- [x] Send notification to workspace admins requesting approval
- [x] On approval: resume flow execution from the paused step
- [x] On rejection: mark flow run as failed with rejection reason

## T4: Implement flow run history and logs

- [x] Create `flow-run-history.tsx` showing all runs for a flow
- [x] Display run status, trigger source, duration, and step count
- [x] Create `flow-run-detail.tsx` showing step-by-step execution log
- [x] Each step shows: node name, status, input data, output data, duration
- [x] Failed steps show error details
- [x] Add filtering by status (running/completed/failed) and date range

## T5: Add dry-run mode for testing flows

- [x] Add "Dry Run" button to flow editor toolbar
- [x] Dry run traverses the graph and validates each step without executing real actions
- [x] Validate: are all required configs present? Do referenced entities exist?
- [x] Show dry-run results as a step-by-step report (pass/fail per node)
- [x] Highlight configuration issues in the flow editor canvas
- [x] Dry runs do not create real threads, tasks, or notifications
