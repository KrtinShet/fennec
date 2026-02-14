# E19-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Independent tasks run in parallel sandboxes

- [ ] Given 3 independent tasks, all 3 are dispatched and running simultaneously
- [ ] Each task has its own isolated sandbox environment
- [ ] Each task has its own agent process
- [ ] Tasks do not interfere with each other's execution

### AC2: Dependent tasks wait for blockers

- [ ] A task with blockers does not dispatch until all blockers complete
- [ ] When the last blocker completes, the dependent task dispatches automatically
- [ ] Failed blocker tasks are handled gracefully (dependent tasks are blocked with clear status)

### AC3: Concurrency limits are respected

- [ ] No more than the configured concurrency limit tasks run at once
- [ ] Excess tasks queue and dispatch as running tasks complete
- [ ] Workspace-level concurrency settings are enforced

### AC4: Dashboard shows parallel progress

- [ ] All active tasks are visible in the progress view
- [ ] Task status updates in real-time (running, completed, blocked)
- [ ] Dependency relationships are visually clear
- [ ] Completed tasks show elapsed time and cost
