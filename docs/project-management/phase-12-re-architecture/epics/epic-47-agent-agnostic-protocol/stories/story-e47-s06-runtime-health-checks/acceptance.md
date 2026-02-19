# E47-S06 Acceptance Criteria

- [x] `checkHealth()` method exists on all `AgentRuntime` implementations
- [x] Periodic health check loop runs at configurable interval
- [x] Unhealthy runtimes are detected after consecutive failure threshold
- [x] Automatic failover routes to healthy alternative when primary runtime is down
- [x] `GET /api/health/runtimes` returns current health status for all runtimes
- [x] Health status changes are logged
- [x] Unit tests cover healthy, unhealthy, and failover scenarios
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
