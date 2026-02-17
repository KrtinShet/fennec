# E31-S01 Acceptance Criteria

- [ ] Thread lock is released after task execution completes (success path)
- [ ] Thread lock is released after task execution fails (failure path)
- [ ] A second task can execute on the same thread immediately after the first completes
- [ ] Sandbox cleanup does not hold DB transaction lock during Docker operations
- [ ] Rate limiter buckets are evicted after inactivity
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
