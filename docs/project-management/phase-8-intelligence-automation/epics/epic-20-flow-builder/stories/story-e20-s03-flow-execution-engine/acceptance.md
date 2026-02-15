# E20-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Flows execute multi-step pipelines

- [x] A flow with trigger -> action -> action executes both actions in sequence
- [x] A flow with trigger -> condition -> action(true) / action(false) follows the correct branch
- [x] All node types (trigger, action, condition, approval gate) execute correctly
- [x] Flow execution handles errors at individual steps without crashing

### AC2: Approval gates pause execution

- [x] Reaching an approval gate pauses the flow run
- [x] A notification is sent to workspace admins
- [x] Approving resumes execution from the paused point
- [x] Rejecting marks the flow run as failed with the rejection reason
- [x] Approval status is visible in the flow run detail view

### AC3: Run history is tracked

- [x] Every flow execution creates a flow run record
- [x] Each step within the run is tracked with status, timing, and I/O data
- [x] Flow run history page shows all runs with correct status and timing
- [x] Flow run detail page shows step-by-step execution log

### AC4: Dry-run mode validates flows

- [x] Dry run validates all node configurations without executing real actions
- [x] Dry run reports pass/fail for each step
- [x] Configuration issues are highlighted in the flow editor
- [x] No real threads, tasks, or notifications are created during dry run

### AC5: Real-time updates work

- [x] Flow run status updates appear in the UI without page reload
- [x] Step status changes are reflected in the run detail view in real-time
- [x] Approval gate notifications appear immediately when reached
