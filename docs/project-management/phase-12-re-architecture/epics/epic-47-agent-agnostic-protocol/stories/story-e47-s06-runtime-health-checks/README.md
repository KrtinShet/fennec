# E47-S06 - Runtime Health Checks

## Overview

- Epic: [E47 - Agent-Agnostic Protocol](../../README.md)
- Sprint: SPR-23
- Status: Planned

## Goal

Implement liveness and readiness probes for each registered agent runtime so the system can detect unhealthy runtimes and route tasks to healthy alternatives. Add automatic failover when a runtime becomes unavailable.

## Deliverables

- `HealthCheck` interface added to `AgentRuntime`: `checkHealth(): Promise<HealthStatus>`
- `HealthStatus` type: `{ healthy: boolean, latencyMs: number, lastChecked: Date, error?: string }`
- Periodic health check loop in daemon startup
- Automatic failover: if configured runtime is unhealthy, fall back to next available
- Health status exposed via API endpoint for monitoring

## Dependencies

- E47-S03 (Runtime Registry) — health checks run against registered runtimes

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
