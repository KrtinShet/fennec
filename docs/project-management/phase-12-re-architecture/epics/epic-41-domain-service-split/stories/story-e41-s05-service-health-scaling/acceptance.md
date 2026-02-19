# E41-S05 Acceptance Criteria

- [x] All four processes (api-server, execution-engine, worker, gateway) have `/health` and `/ready` endpoints
- [x] `/health` returns correct status, active session/job counts, and uptime
- [x] `/ready` returns 503 if DB connection or pg LISTEN channels are not active
- [x] API server graceful shutdown: drains in-flight requests within 10s on SIGTERM
- [x] Execution engine graceful shutdown: stops polling, waits up to 60s for active executions
- [x] Worker graceful shutdown: waits up to 120s for in-flight jobs
- [x] Gateway graceful shutdown: calls `drainAndShutdown()` on SIGTERM
- [x] `docker-compose.yml` has all four services with correct inter-service URLs and `depends_on`
- [x] Each Docker Compose service has a `healthcheck` block using its `/ready` endpoint
- [x] K8s manifests exist in `infra/k8s/` for all four services with HPA configs
- [x] Each K8s Deployment has `livenessProbe`, `readinessProbe`, and `preStop` hook
- [x] Load test baseline document exists at `docs/system-design/service-performance-baseline.md`
- [x] `pnpm build` succeeds for all packages and apps

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
