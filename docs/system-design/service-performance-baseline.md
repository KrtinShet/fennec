# Service Performance Baseline

Expected baseline performance characteristics for each Fennec service process. These targets inform scaling configuration (HPA thresholds, resource limits) and serve as benchmarks for future load testing.

## API Server (port 8889)

| Metric          | Baseline Target |
| --------------- | --------------- |
| RPS (sustained) | 200-500         |
| P50 latency     | < 50ms          |
| P99 latency     | < 200ms         |
| Memory (idle)   | ~120MB          |
| Memory (peak)   | ~400MB          |
| CPU (idle)      | < 5%            |

The API server handles REST endpoints and WebSocket connections. Most routes are lightweight CRUD backed by PostgreSQL with Drizzle ORM. Latency is dominated by database query time. WebSocket connections are long-lived and consume ~10KB per connection.

**Scaling strategy**: CPU-based HPA at 60% utilization. Min 2 replicas for availability, max 10 for burst traffic. Stateless -- any replica can serve any request.

## Execution Engine (port 8891)

| Metric                    | Baseline Target |
| ------------------------- | --------------- |
| Concurrent task sessions  | 3 per instance  |
| Concurrent turn sessions  | 2 per instance  |
| P50 task dispatch latency | < 500ms         |
| P99 task dispatch latency | < 2s            |
| Memory (idle)             | ~150MB          |
| Memory (peak)             | ~800MB          |
| CPU (idle)                | < 5%            |

The execution engine manages the task queue and turn processor. It does not run agent processes directly -- it dispatches to the gateway. CPU spikes during context compilation and sandbox provisioning. The pg LISTEN/NOTIFY event bus drives real-time dispatch.

**Scaling strategy**: CPU-based HPA at 80% utilization. Min 1, max 5. Each replica independently polls and claims tasks via `FOR UPDATE SKIP LOCKED`, so horizontal scaling is safe.

## Worker (port 8892)

| Metric                             | Baseline Target |
| ---------------------------------- | --------------- |
| Concurrent jobs                    | 5 per instance  |
| P50 job duration (context compile) | < 3s            |
| P99 job duration (context compile) | < 10s           |
| P50 job duration (cost calculate)  | < 500ms         |
| Memory (idle)                      | ~80MB           |
| Memory (peak)                      | ~400MB          |
| CPU (idle)                         | < 3%            |

The worker runs background jobs dispatched via pg NOTIFY. Context compilation is the heaviest job (fetches project/thread/skill data, assembles system prompt). Cost calculation is lightweight.

**Scaling strategy**: Memory-based HPA at 70% utilization. Min 1, max 3. Each replica listens on the same pg channels -- pg distributes notifications round-robin across listeners.

## Gateway (port 8890)

| Metric                        | Baseline Target                  |
| ----------------------------- | -------------------------------- |
| Max concurrent agent sessions | 10 per instance                  |
| Memory per session            | ~50-200MB (Claude CLI process)   |
| P50 session startup           | < 2s                             |
| P99 session startup           | < 5s                             |
| Memory (idle)                 | ~100MB                           |
| Memory (peak)                 | ~2GB (10 sessions)               |
| CPU per session               | ~10-30% during active generation |

The gateway spawns Claude CLI child processes. Each session is a long-running process (minutes to hours). Memory and CPU scale linearly with active sessions. The gateway is the most resource-intensive service.

**Scaling strategy**: No HPA (manual scaling recommended). Each gateway instance has a fixed `GATEWAY_MAX_SESSIONS` limit. Add replicas based on expected concurrent agent sessions. Session affinity is not required -- each request carries its own routing info.

## Database (PostgreSQL)

| Metric                      | Baseline Target |
| --------------------------- | --------------- |
| Max connections             | 100 (default)   |
| Connection pool per service | 10-20           |
| P50 query latency           | < 5ms           |
| P99 query latency           | < 50ms          |

All services connect to the same PostgreSQL instance. Connection pooling (via Drizzle/pg) keeps connection counts manageable. LISTEN/NOTIFY channels add 1 persistent connection per listener.

## Notes

- These baselines are estimates based on architecture analysis, not measured load test results.
- Actual performance will vary based on payload size, query complexity, and Claude API response times.
- Gateway memory is the primary scaling constraint -- each Claude CLI process is memory-heavy.
- Future work: run k6 or Artillery load tests to validate and refine these numbers.
