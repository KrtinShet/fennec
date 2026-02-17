# E31-S04 Acceptance Criteria

- [ ] Daemon teardown completes message flush before exit
- [ ] Daemon shutdown is graceful (no SIGKILL of process group)
- [ ] Multiple clients can connect to daemon Unix socket simultaneously
- [ ] Same message content in different turns is not falsely deduplicated
- [ ] Temp files are tracked and cleaned per-invocation, not globally
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
