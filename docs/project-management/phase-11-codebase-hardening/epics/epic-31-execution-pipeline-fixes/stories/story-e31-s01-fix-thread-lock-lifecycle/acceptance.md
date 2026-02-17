# E31-S01 Acceptance Criteria

- [x] Thread lock is released after task execution completes (success path)
- [x] Thread lock is released after task execution fails (failure path)
- [x] A second task can execute on the same thread immediately after the first completes
- [x] Sandbox cleanup does not hold DB transaction lock during Docker operations
- [x] Rate limiter buckets are evicted after inactivity
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
