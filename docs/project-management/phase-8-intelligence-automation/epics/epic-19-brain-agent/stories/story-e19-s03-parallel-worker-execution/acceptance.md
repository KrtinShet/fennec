# E19-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Independent tasks run in parallel sandboxes

- [x] Given 3 independent tasks, all 3 are dispatched and running simultaneously
- [x] Each task has its own isolated sandbox environment
- [x] Each task has its own agent process
- [x] Tasks do not interfere with each other's execution

### AC2: Dependent tasks wait for blockers

- [x] A task with blockers does not dispatch until all blockers complete
- [x] When the last blocker completes, the dependent task dispatches automatically
- [x] Failed blocker tasks are handled gracefully (dependent tasks are blocked with clear status)

### AC3: Concurrency limits are respected

- [x] No more than the configured concurrency limit tasks run at once
- [x] Excess tasks queue and dispatch as running tasks complete
- [x] Workspace-level concurrency settings are enforced

### AC4: Dashboard shows parallel progress

- [x] All active tasks are visible in the progress view
- [x] Task status updates in real-time (running, completed, blocked)
- [x] Dependency relationships are visually clear
- [x] Completed tasks show elapsed time and cost
