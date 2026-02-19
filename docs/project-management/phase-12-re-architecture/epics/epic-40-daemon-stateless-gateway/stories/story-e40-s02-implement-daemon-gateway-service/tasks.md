# E40-S02 Task Breakdown

## T1. Scaffold Gateway App

- [x] Create `apps/gateway/` directory with `package.json` using `@fennec/gateway` name
- [x] Add `apps/gateway` to `pnpm-workspace.yaml` workspaces array
- [x] Add `apps/gateway` to `turbo.json` pipeline with `"dependsOn": ["^build"]`
- [x] Create `apps/gateway/tsconfig.json` extending root `tsconfig.json`
- [x] Create `apps/gateway/src/index.ts` — entry point that starts the Hono server on `GATEWAY_PORT` (default 8890)
- [x] Create `apps/gateway/src/app.ts` — Hono app factory with routes mounted
- [x] Add `"gateway": "pnpm --filter @fennec/gateway dev"` to root `package.json` dev scripts; update `pnpm dev` to include gateway

## T2. Implement Execution Request Handler

- [x] Create `apps/gateway/src/routes/execute.ts` — `POST /execute` handler
- [x] Validate incoming `ExecutionRequest` against the type schema (zod validation)
- [x] Check capacity: if `activeSessions >= maxSessions` return `{ error: 'CAPACITY_EXCEEDED', retryAfterMs: 5000 }`
- [x] Register session in `ProcessManager` (E40-S04), return `{ requestId, status: 'accepted' }` immediately (non-blocking)
- [x] Process spawning happens asynchronously; results delivered via callback to `callbackUrl` in request
- [x] Add `X-Gateway-Token` header validation — gateway validates `GATEWAY_SECRET` env var against header

## T3. Implement Result Streaming Back to API

- [x] Create `apps/gateway/src/lib/result-delivery.ts`
- [x] Function `deliverEvent(callbackUrl: string, token: string, event: ExecutionResult): Promise<void>` — POST to API's `/api/daemon-event`
- [x] Retry logic: 3 attempts with 1s/3s/9s backoff for transient HTTP errors (5xx, network timeout)
- [x] Buffer events in memory if delivery fails (up to 50 events per session), flush on reconnect
- [x] Log delivery failures with `requestId` for debugging

## T4. Implement Health Endpoint

- [x] Create `apps/gateway/src/routes/health.ts` — `GET /health`
- [x] Returns `GatewayHealthResponse`: `{ status, activeSessions, maxSessions, uptime, version }`
- [x] `status: 'degraded'` if `activeSessions / maxSessions > 0.9`
- [x] Add `GET /ready` — returns 200 only if gateway has connected to at least one sandbox provider successfully (used in K8s readiness probe)

## T5. Wire Gateway Client into API Server

- [x] Create `apps/api/src/lib/gateway-client.ts` — HTTP client wrapping `ExecutionRequest` dispatch
- [x] `sendExecutionRequest(req: ExecutionRequest): Promise<{ requestId: string }>` — POST to `GATEWAY_URL/execute`
- [x] Replace `writeToUnixSocket(socketPath, token, payload)` call in `apps/api/src/services/queue.ts` `executeTask()` function with `await gatewayClient.sendExecutionRequest(...)`
- [x] Replace `writeToUnixSocket(socketPath, token, payload)` call in `apps/api/src/services/turn-processor.ts` `dispatchTurn()` function similarly
- [x] Remove imports of `writeToUnixSocket` and `defaultUnixSocketPath` from `@fennec/daemon/runtime` and `@fennec/daemon/shared` from both files
- [x] Add `GATEWAY_URL` and `GATEWAY_SECRET` to `.env.example` and api-server config

## T6. Unit Tests

- [x] `apps/gateway/src/__tests__/execute.test.ts` — test request validation, capacity check, immediate response
- [x] `apps/gateway/src/__tests__/result-delivery.test.ts` — test retry logic, buffering, flush
- [x] Mock `ProcessManager` in tests so no actual Claude CLI processes are spawned

---

Total Estimate: 3 days
