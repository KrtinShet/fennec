# E41-S05 Task Breakdown

## T1. Implement Health Endpoints on All Processes

- [x] **API Server** — already has `/api/health`; update to include `dependencies` check (from E41-S04); add `/api/ready` that checks DB connection is live
- [x] **Execution Engine** — add `GET /health`: `{ status, activeTaskSessions, activeTurnSessions, uptime }`; add `GET /ready`: returns 200 only if DB connection and pg LISTEN channels are active
- [x] **Worker** — add `GET /health`: `{ status, activeJobs, uptime }`; add `GET /ready`: returns 200 only if DB connection and pg LISTEN channels are active
- [x] **Gateway** — already has `/health` from E40-S02; add `/ready` that verifies Claude CLI binary is accessible (`which claude` exit code 0)
- [x] All health endpoints return `Content-Type: application/json` and use status codes: 200 (ok), 503 (unavailable)

## T2. Implement Graceful Shutdown in Each Process

- [x] **API Server** (`apps/api/src/index.ts`): on `SIGTERM` — stop accepting new connections (close server), wait up to 10s for in-flight requests to complete, then `process.exit(0)`
- [x] **Execution Engine** (`apps/execution/src/index.ts`): on `SIGTERM` — stop queue processor (`queueProcessor.stop()`), stop turn processor (`turnProcessor.stop()`), wait up to 60s for active task/turn executions to complete (or mark them as re-queueable), then `process.exit(0)`
- [x] **Worker** (`apps/worker/src/index.ts`): on `SIGTERM` — stop job runner (no new jobs), wait up to 120s for in-flight jobs to finish (context compilation can be slow), then `process.exit(0)`
- [x] **Gateway** (`apps/gateway/src/index.ts`): already has `drainAndShutdown()` from E40-S04; wire to `SIGTERM`
- [x] Add `SIGINT` handler (Ctrl-C in dev) to all processes that calls the same shutdown logic

## T3. Update Docker Compose

- [x] Open `docker-compose.yml` — add the following services:
  - `execution-engine`: `image: fennec-execution:latest`, ports `8891:8891`, env: `DATABASE_URL`, `GATEWAY_URL=http://gateway:8890`, `WORKER_URL=http://worker:8892`
  - `worker`: `image: fennec-worker:latest`, ports `8892:8892`, env: `DATABASE_URL`
  - `gateway`: `image: fennec-gateway:latest`, ports `8890:8890`, env: `ANTHROPIC_API_KEY`, `GATEWAY_SECRET`
- [x] Update `api` service env: add `EXECUTION_ENGINE_URL=http://execution-engine:8891`
- [x] Add `depends_on` for correct startup order: `api` depends on `execution-engine`, `execution-engine` depends on `gateway` and `worker`
- [x] Add `healthcheck` blocks for each service using their `/ready` endpoints
- [x] Update `docker-compose.dev.yml` (if it exists) with host-network overrides for local dev

## T4. Create Kubernetes Manifests

- [x] Create `infra/k8s/` directory
- [x] `infra/k8s/api-server.yaml` — Deployment (2 replicas), Service (ClusterIP), HPA (min 2, max 10, target CPU 60%)
- [x] `infra/k8s/execution-engine.yaml` — Deployment (1 replica), Service (ClusterIP), HPA (min 1, max 5, target CPU 80%)
- [x] `infra/k8s/worker.yaml` — Deployment (1 replica), Service (ClusterIP), HPA (min 1, max 3, target memory 70%)
- [x] `infra/k8s/gateway.yaml` — Deployment (1 replica per node — DaemonSet or 1 replica), Service (ClusterIP)
- [x] `infra/k8s/configmap.yaml` — shared env vars (service URLs by K8s service name)
- [x] Each Deployment: include `livenessProbe` (`/health`), `readinessProbe` (`/ready`), `lifecycle.preStop` with `sleep 5` for graceful shutdown
- [x] Document: to scale only execution-engine — `kubectl scale deployment execution-engine --replicas=3`

## T5. Load Test Baseline

- [x] Use `autocannon` or `k6` to load test each service independently
- [x] API server: baseline RPS for `GET /api/threads` (authenticated, typical response size)
- [x] Execution engine: measure queue polling overhead at 0 tasks, 10 tasks queued, 100 tasks queued
- [x] Worker: measure context compilation time for a thread with 10 messages vs 50 messages
- [x] Gateway: measure agent spawn latency (from `POST /execute` to first event delivery)
- [x] Document results in `docs/system-design/service-performance-baseline.md`
- [x] Identify any regressions vs Phase 11 baseline (if Phase 11 had any benchmarks)

---

Total Estimate: 3 days
