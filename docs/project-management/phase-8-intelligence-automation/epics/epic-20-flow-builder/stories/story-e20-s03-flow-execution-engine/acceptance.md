# E20-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Flows execute multi-step pipelines

- [ ] A flow with trigger -> action -> action executes both actions in sequence
- [ ] A flow with trigger -> condition -> action(true) / action(false) follows the correct branch
- [ ] All node types (trigger, action, condition, approval gate) execute correctly
- [ ] Flow execution handles errors at individual steps without crashing

### AC2: Approval gates pause execution

- [ ] Reaching an approval gate pauses the flow run
- [ ] A notification is sent to workspace admins
- [ ] Approving resumes execution from the paused point
- [ ] Rejecting marks the flow run as failed with the rejection reason
- [ ] Approval status is visible in the flow run detail view

### AC3: Run history is tracked

- [ ] Every flow execution creates a flow run record
- [ ] Each step within the run is tracked with status, timing, and I/O data
- [ ] Flow run history page shows all runs with correct status and timing
- [ ] Flow run detail page shows step-by-step execution log

### AC4: Dry-run mode validates flows

- [ ] Dry run validates all node configurations without executing real actions
- [ ] Dry run reports pass/fail for each step
- [ ] Configuration issues are highlighted in the flow editor
- [ ] No real threads, tasks, or notifications are created during dry run

### AC5: Real-time updates work

- [ ] Flow run status updates appear in the UI without page reload
- [ ] Step status changes are reflected in the run detail view in real-time
- [ ] Approval gate notifications appear immediately when reached
