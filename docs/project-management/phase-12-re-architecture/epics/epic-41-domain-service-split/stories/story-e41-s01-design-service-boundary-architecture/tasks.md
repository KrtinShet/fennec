# E41-S01 Task Breakdown

## T1. Map Current Service Files to Processes

- [x] Create `docs/system-design/service-boundary-map.md`
- [x] **API Server** (`apps/api/`) — keeps: `routes/`, `middleware/`, `lib/`, `services/workspace.ts`, `services/project.ts`, `services/thread.ts` (CRUD only), `services/billing.ts`, `services/agent.ts`, `services/sprint.ts`, `services/story.ts`, `services/task.ts` (CRUD, not execution)
- [x] **Execution Engine** (`apps/execution/`) — receives: `services/queue.ts` (`ThreadQueueProcessor`), `services/turn-processor.ts` (`TurnProcessor`), `services/sandbox-manager.ts`, `routes/daemon-event.ts` (execution callback receiver)
- [x] **Worker** (`apps/worker/`) — receives: `services/context-compiler.ts`, cost calculation logic from `services/billing.ts`, webhook delivery (future)
- [x] Document what stays shared: `packages/db`, `packages/auth`, `packages/types`, `packages/utils`
- [x] Identify files that need splitting: `services/billing.ts` (CRUD stays in API, cost calculation moves to worker)

## T2. Design DB Connection Pool Strategy

- [x] Document: each process gets its own Drizzle DB instance using `DATABASE_URL` env var
- [x] API Server: pool size 10 (handles web requests, short-lived queries)
- [x] Execution Engine: pool size 5 (long-polling + state updates during execution)
- [x] Worker: pool size 3 (batch processing, long-running queries acceptable)
- [x] Document Postgres max_connections budget: `10 + 5 + 3 + 2 (drizzle studio) = 20`, well under default `100`
- [x] All processes use the same `DATABASE_URL` — no separate DBs, just separate pools

## T3. Design Inter-Service Communication (pg NOTIFY channels)

- [x] Define notification channels (extending E39's channel list):
  - `execution_engine:task_queued` — API server notifies execution engine when task status = 'queued'
  - `execution_engine:turn_pending` — API server notifies execution engine when turn status = 'pending'
  - `worker:compile_context` — execution engine requests context compilation from worker before dispatch
  - `worker:calculate_cost` — execution engine notifies worker of completed execution for cost calculation
  - `api_server:turn_complete` — execution engine notifies API server of turn completion (for WebSocket broadcast)
- [x] Define notification payload schema for each channel: `{ channel, payload: { entityId, workspaceId, ... } }`
- [x] Document: execution engine LISTENS on `execution_engine:*`; worker LISTENS on `worker:*`; api-server LISTENS on `api_server:*`

## T4. Design Service Discovery

- [x] Dev: hardcoded env vars — `EXECUTION_ENGINE_URL=http://localhost:8891`, `WORKER_URL=http://localhost:8892`
- [x] Prod (K8s): DNS-based — `http://execution-engine:8891`, `http://worker:8892`; defined in K8s Service manifests
- [x] Define env vars for each process in `.env.example` — each process only needs the URLs of services it calls directly
- [x] API Server needs: `EXECUTION_ENGINE_URL` (to check execution engine health), `WORKER_URL` (not needed — worker is triggered via pg NOTIFY)
- [x] Execution Engine needs: `GATEWAY_URL` (E40), `WORKER_URL` (for context compilation requests if HTTP is used)

## T5. Write Service Boundary ADR

- [x] Create `docs/system-design/domain-service-split-adr.md`
- [x] Document decision: 3 processes vs 2 processes vs microservices — explain why 3 (API/execution/worker) hits the right tradeoff
- [x] Document: what would cause us to add a 4th process (e.g., a dedicated webhook delivery service)
- [x] Document shared concerns: structured logging format, trace ID propagation, health check contract
- [ ] Get sign-off before implementation starts (E41-S02)

---

Total Estimate: 2 days
