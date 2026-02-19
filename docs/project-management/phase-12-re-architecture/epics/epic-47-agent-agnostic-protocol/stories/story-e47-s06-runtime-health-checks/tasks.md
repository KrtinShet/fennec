# E47-S06 Task Breakdown

## T1. Define HealthCheck interface

- [ ] Add `checkHealth(): Promise<HealthStatus>` to `AgentRuntime` interface in `packages/types/src/agent-protocol.ts`
- [ ] Define `HealthStatus` type: healthy, latencyMs, lastChecked, error, runtimeVersion
- [ ] Define `HealthCheckConfig`: interval, timeout, failureThreshold, successThreshold

## T2. Implement health checks per adapter

- [ ] Claude CLI: verify `claude` binary is accessible and responsive (`claude --version`)
- [ ] Gemini: verify API key is valid and endpoint is reachable
- [ ] Codex/Amp/Opencode: verify binary exists and is executable
- [ ] Each check has a configurable timeout (default 5s)

## T3. Implement periodic health check loop

- [ ] Add `startHealthChecks(interval: number)` to `RuntimeRegistry`
- [ ] Run health checks for all registered runtimes on the configured interval (default 60s)
- [ ] Track consecutive failures: mark runtime as unhealthy after N consecutive failures (default 3)
- [ ] Mark runtime as healthy after M consecutive successes (default 1)
- [ ] Log health status changes

## T4. Implement automatic failover

- [ ] When `registry.resolve(agentType)` is called and the requested runtime is unhealthy:
  - [ ] Log a warning with the unhealthy runtime details
  - [ ] Fall back to the next healthy runtime in priority order
  - [ ] If no healthy runtimes exist, throw a clear error
- [ ] Failover decisions are logged for debugging

## T5. Expose health status via API

- [ ] Add `GET /api/health/runtimes` endpoint returning health status for all registered runtimes
- [ ] Include: agentType, healthy, latencyMs, lastChecked, consecutiveFailures
- [ ] Protected by authMiddleware (admin-level access)

---

Total Estimate: 6 hours (1.5 days)
