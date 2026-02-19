# E47-S06 Acceptance Criteria

- [ ] `checkHealth()` method exists on all `AgentRuntime` implementations
- [ ] Periodic health check loop runs at configurable interval
- [ ] Unhealthy runtimes are detected after consecutive failure threshold
- [ ] Automatic failover routes to healthy alternative when primary runtime is down
- [ ] `GET /api/health/runtimes` returns current health status for all runtimes
- [ ] Health status changes are logged
- [ ] Unit tests cover healthy, unhealthy, and failover scenarios
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
