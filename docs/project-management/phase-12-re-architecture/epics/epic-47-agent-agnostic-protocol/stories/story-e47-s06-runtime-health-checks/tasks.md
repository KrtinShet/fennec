# E47-S06 Task Breakdown

## T1. Define HealthCheck interface

- [x] Add `checkHealth(): Promise<HealthStatus>` to `AgentRuntime` interface in `packages/types/src/agent-protocol.ts`
- [x] Define `HealthStatus` type: healthy, latencyMs, lastChecked, error, runtimeVersion
- [x] Define `HealthCheckConfig`: interval, timeout, failureThreshold, successThreshold

## T2. Implement health checks per adapter

- [x] Claude CLI: verify `claude` binary is accessible and responsive (`claude --version`)
- [x] Gemini: verify API key is valid and endpoint is reachable
- [x] Codex/Amp/Opencode: verify binary exists and is executable
- [x] Each check has a configurable timeout (default 5s)

## T3. Implement periodic health check loop

- [x] Add `startHealthChecks(interval: number)` to `RuntimeRegistry`
- [x] Run health checks for all registered runtimes on the configured interval (default 60s)
- [x] Track consecutive failures: mark runtime as unhealthy after N consecutive failures (default 3)
- [x] Mark runtime as healthy after M consecutive successes (default 1)
- [x] Log health status changes

## T4. Implement automatic failover

- [x] When `registry.resolve(agentType)` is called and the requested runtime is unhealthy:
  - [x] Log a warning with the unhealthy runtime details
  - [x] Fall back to the next healthy runtime in priority order
  - [x] If no healthy runtimes exist, throw a clear error
- [x] Failover decisions are logged for debugging

## T5. Expose health status via API

- [x] Add `GET /api/health/runtimes` endpoint returning health status for all registered runtimes
- [x] Include: agentType, healthy, latencyMs, lastChecked, consecutiveFailures
- [x] Protected by authMiddleware (admin-level access)

---

Total Estimate: 6 hours (1.5 days)
