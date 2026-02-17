# E31-S03 Acceptance Criteria

- [ ] A task and a turn for the same thread cannot be dispatched simultaneously
- [ ] New turns inherit agent model and permission mode from thread settings
- [ ] Queued messages are dispatched within <100ms (no 2s polling delay)
- [ ] Task cascade only fires for task-based execution, not turn-based
- [ ] resolveRepoCredentials is a single shared function, not duplicated
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
