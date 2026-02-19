# E40-S02 Task Breakdown

## T1. Scaffold Gateway App

- [ ] Create `apps/gateway/` directory with `package.json` using `@fennec/gateway` name
- [ ] Add `apps/gateway` to `pnpm-workspace.yaml` workspaces array
- [ ] Add `apps/gateway` to `turbo.json` pipeline with `"dependsOn": ["^build"]`
- [ ] Create `apps/gateway/tsconfig.json` extending root `tsconfig.json`
- [ ] Create `apps/gateway/src/index.ts` — entry point that starts the Hono server on `GATEWAY_PORT` (default 8890)
- [ ] Create `apps/gateway/src/app.ts` — Hono app factory with routes mounted
- [ ] Add `"gateway": "pnpm --filter @fennec/gateway dev"` to root `package.json` dev scripts; update `pnpm dev` to include gateway

## T2. Implement Execution Request Handler

- [ ] Create `apps/gateway/src/routes/execute.ts` — `POST /execute` handler
- [ ] Validate incoming `ExecutionRequest` against the type schema (zod validation)
- [ ] Check capacity: if `activeSessions >= maxSessions` return `{ error: 'CAPACITY_EXCEEDED', retryAfterMs: 5000 }`
- [ ] Register session in `ProcessManager` (E40-S04), return `{ requestId, status: 'accepted' }` immediately (non-blocking)
- [ ] Process spawning happens asynchronously; results delivered via callback to `callbackUrl` in request
- [ ] Add `X-Gateway-Token` header validation — gateway validates `GATEWAY_SECRET` env var against header

## T3. Implement Result Streaming Back to API

- [ ] Create `apps/gateway/src/lib/result-delivery.ts`
- [ ] Function `deliverEvent(callbackUrl: string, token: string, event: ExecutionResult): Promise<void>` — POST to API's `/api/daemon-event`
- [ ] Retry logic: 3 attempts with 1s/3s/9s backoff for transient HTTP errors (5xx, network timeout)
- [ ] Buffer events in memory if delivery fails (up to 50 events per session), flush on reconnect
- [ ] Log delivery failures with `requestId` for debugging

## T4. Implement Health Endpoint

- [ ] Create `apps/gateway/src/routes/health.ts` — `GET /health`
- [ ] Returns `GatewayHealthResponse`: `{ status, activeSessions, maxSessions, uptime, version }`
- [ ] `status: 'degraded'` if `activeSessions / maxSessions > 0.9`
- [ ] Add `GET /ready` — returns 200 only if gateway has connected to at least one sandbox provider successfully (used in K8s readiness probe)

## T5. Wire Gateway Client into API Server

- [ ] Create `apps/api/src/lib/gateway-client.ts` — HTTP client wrapping `ExecutionRequest` dispatch
- [ ] `sendExecutionRequest(req: ExecutionRequest): Promise<{ requestId: string }>` — POST to `GATEWAY_URL/execute`
- [ ] Replace `writeToUnixSocket(socketPath, token, payload)` call in `apps/api/src/services/queue.ts` `executeTask()` function with `await gatewayClient.sendExecutionRequest(...)`
- [ ] Replace `writeToUnixSocket(socketPath, token, payload)` call in `apps/api/src/services/turn-processor.ts` `dispatchTurn()` function similarly
- [ ] Remove imports of `writeToUnixSocket` and `defaultUnixSocketPath` from `@fennec/daemon/runtime` and `@fennec/daemon/shared` from both files
- [ ] Add `GATEWAY_URL` and `GATEWAY_SECRET` to `.env.example` and api-server config

## T6. Unit Tests

- [ ] `apps/gateway/src/__tests__/execute.test.ts` — test request validation, capacity check, immediate response
- [ ] `apps/gateway/src/__tests__/result-delivery.test.ts` — test retry logic, buffering, flush
- [ ] Mock `ProcessManager` in tests so no actual Claude CLI processes are spawned

---

Total Estimate: 3 days
