# E41-S04 Task Breakdown

## T1. Harden pg NOTIFY Client

- [x] Open `packages/realtime/src/` — locate or create `pg-notify-client.ts`
- [x] Implement `PgNotifyClient` class with automatic reconnection: if the pg connection drops, reconnect with exponential backoff (1s, 2s, 4s, max 30s)
- [x] Re-subscribe to all registered `LISTEN` channels after reconnection (the subscribe list is kept in memory)
- [x] Missed notification detection: after reconnect, query a `notifications_log` table (or use event IDs) to detect and replay missed notifications within a configurable window (default: 5 min)
- [x] Expose `subscribe(channel: string, handler: (payload: unknown) => void): () => void` — returns unsubscribe function
- [x] Expose `notify(channel: string, payload: unknown): Promise<void>` — wraps `pg_notify()` SQL call
- [x] Export from `packages/realtime/src/index.ts`

## T2. Implement Trace ID Propagation

- [x] Create `packages/utils/src/trace.ts` — `generateTraceId(): string` (UUID v4), `getTraceId(headers: Headers): string | null`, `injectTraceId(headers: Headers, traceId: string): void`
- [x] In `apps/api/src/middleware/` — add `traceMiddleware`: if incoming request has `X-Trace-Id` header, use it; otherwise generate one and attach to `c.set('traceId', id)`
- [x] When API server sends pg NOTIFY to execution engine — include `traceId` in the notification payload: `{ ...entityPayload, traceId }`
- [x] When execution engine sends pg NOTIFY to worker — propagate the same `traceId` from the original notification
- [x] When gateway-client sends HTTP POST to gateway — include `X-Trace-Id` header
- [x] When execution engine's `daemon-event` handler processes a result — log the `traceId` alongside the result
- [x] Add `traceId` field to all structured log lines in all three processes

## T3. Define Cross-Service Error Handling Contract

- [x] Create `docs/system-design/cross-service-error-handling.md`
- [x] Define error categories:
  - `TRANSIENT` — retry immediately (network blip, lock timeout): max 3 retries, 1s/3s/9s backoff
  - `CAPACITY` — retry after backoff (service at capacity): use `retryAfterMs` from response
  - `FATAL` — no retry (invalid payload, auth failure): mark entity as failed, alert
- [x] Document: which errors each process emits and what the consumer should do
- [x] In execution engine: if gateway returns `CAPACITY_EXCEEDED`, re-queue the task with `retryAfter = NOW() + retryAfterMs`
- [x] In execution engine: if worker returns `job_failed`, mark the associated task/turn as failed with error message from payload
- [x] In worker: if pg NOTIFY handler throws, catch and emit `{requester}:job_failed` — never let unhandled exceptions kill the worker process

## T4. Service Registry Config

- [x] Create `packages/utils/src/service-registry.ts` — `getServiceUrl(service: 'api' | 'execution' | 'worker' | 'gateway'): string`
- [x] Reads from env vars: `API_URL`, `EXECUTION_ENGINE_URL`, `WORKER_URL`, `GATEWAY_URL`
- [x] Throws at startup if any required URL is missing (fail-fast instead of getting random 404s at runtime)
- [x] Update `.env.example` for each app with only the service URLs that app needs
- [x] Update `docker-compose.yml` — add `execution`, `worker`, `gateway` services with correct `EXECUTION_ENGINE_URL`, `WORKER_URL`, `GATEWAY_URL` env vars pointing to other services via Docker network hostnames

## T5. Add Cross-Service Health Monitoring

- [x] In API server `/api/health` — add `dependencies` field: check `EXECUTION_ENGINE_URL/health` and `GATEWAY_URL/health` via HTTP GET (with 2s timeout)
- [x] If a dependency is unhealthy, include it in the health response but don't fail the API server health check (degrade, don't die)
- [x] In execution engine `/health` — check `GATEWAY_URL/health` and `WORKER_URL/health` (ping via pg NOTIFY round-trip or HTTP)
- [x] Log cross-service health check failures at WARN level with the failing service name

---

Total Estimate: 3 days
