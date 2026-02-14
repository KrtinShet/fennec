# E20-S03: Tasks

## T1: Create flow execution engine -- traverse node graph, execute actions

- [ ] Create `flow-engine.ts` with `executeFlow(flowId, triggeredBy)` entry point
- [ ] Parse the flow definition (nodes + edges) into an executable graph
- [ ] Start from the trigger node and follow edges to execute subsequent nodes
- [ ] For action nodes: dispatch the configured action (create thread, run task, etc.)
- [ ] For condition nodes: evaluate the condition and follow the true/false branch
- [ ] Handle errors at any node gracefully (mark step as failed, continue or abort based on config)

## T2: Implement step-by-step execution with status tracking

- [ ] Create `flow_run` schema: `id`, `flowId`, `status` (running/completed/failed/paused), `triggeredBy`, `startedAt`, `completedAt`
- [ ] Create `flow_run_step` schema: `id`, `flowRunId`, `nodeId`, `status` (pending/running/completed/failed/skipped), `input`, `output`, `startedAt`, `completedAt`
- [ ] Update step status as each node executes
- [ ] Emit WebSocket events for step status changes (for real-time UI updates)
- [ ] Calculate total flow run duration from step timestamps

## T3: Implement human-in-the-loop approval gates (flow_approval table)

- [ ] Create a special "approval gate" node type in the flow definition
- [ ] When execution reaches an approval gate, pause the flow run (status: `paused`)
- [ ] Create a `flow_approval` record: `id`, `flowRunId`, `stepId`, `status` (pending/approved/rejected), `requestedAt`, `resolvedAt`, `resolvedBy`
- [ ] Send notification to workspace admins requesting approval
- [ ] On approval: resume flow execution from the paused step
- [ ] On rejection: mark flow run as failed with rejection reason

## T4: Implement flow run history and logs

- [ ] Create `flow-run-history.tsx` showing all runs for a flow
- [ ] Display run status, trigger source, duration, and step count
- [ ] Create `flow-run-detail.tsx` showing step-by-step execution log
- [ ] Each step shows: node name, status, input data, output data, duration
- [ ] Failed steps show error details
- [ ] Add filtering by status (running/completed/failed) and date range

## T5: Add dry-run mode for testing flows

- [ ] Add "Dry Run" button to flow editor toolbar
- [ ] Dry run traverses the graph and validates each step without executing real actions
- [ ] Validate: are all required configs present? Do referenced entities exist?
- [ ] Show dry-run results as a step-by-step report (pass/fail per node)
- [ ] Highlight configuration issues in the flow editor canvas
- [ ] Dry runs do not create real threads, tasks, or notifications
