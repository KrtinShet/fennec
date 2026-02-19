# E41-S02 Task Breakdown

## T1. Scaffold Execution Engine App

- [ ] Create `apps/execution/` directory with `package.json` (`@fennec/execution-engine`)
- [ ] Add `apps/execution` to `pnpm-workspace.yaml` workspaces array
- [ ] Add `apps/execution` to `turbo.json` pipeline
- [ ] Create `apps/execution/tsconfig.json` extending root `tsconfig.json`
- [ ] Create `apps/execution/src/index.ts` — entry point: connects DB, starts Hono server on `EXECUTION_PORT` (default 8891), starts queue processor and turn processor
- [ ] Create `apps/execution/src/app.ts` — Hono app with `/api/daemon-event` route and `/health` endpoint
- [ ] Add execution engine to `pnpm dev` script in root `package.json`

## T2. Move Queue Service

- [ ] Copy `apps/api/src/services/queue.ts` to `apps/execution/src/services/queue.ts`
- [ ] Update all relative imports to use package imports (`@fennec/db`, `@fennec/sandbox`, etc.)
- [ ] Replace `writeToUnixSocket` calls with `gatewayClient.sendExecutionRequest()` from `apps/execution/src/lib/gateway-client.ts` (same client pattern as E40-S02)
- [ ] Verify `ThreadQueueProcessor` still functions: `start()`, `stop()`, `tick()`, `processWorkspace()`, `claimTasks()`, `executeTask()`
- [ ] Remove `apps/api/src/services/queue.ts` — delete the file
- [ ] Remove `ThreadQueueProcessor` import from `apps/api/src/index.ts` (or wherever it's instantiated)

## T3. Move Turn Processor Service

- [ ] Copy `apps/api/src/services/turn-processor.ts` to `apps/execution/src/services/turn-processor.ts`
- [ ] Update imports — replace `writeToUnixSocket` with gateway client call
- [ ] Verify `TurnProcessor` still functions: `start()`, `stop()`, `triggerImmediate()`, `tick()`, `dispatchTurn()`
- [ ] Remove `apps/api/src/services/turn-processor.ts`
- [ ] Remove `TurnProcessor` instantiation from `apps/api/src/index.ts`

## T4. Move Sandbox Manager

- [ ] Copy `apps/api/src/services/sandbox-manager.ts` to `apps/execution/src/services/sandbox-manager.ts`
- [ ] Update imports to use local execution engine types + package imports
- [ ] Verify all functions work: `getOrCreateSandboxForThread()`, `updateSandboxStatus()`, `hibernateIdleSandboxes()`
- [ ] Remove `apps/api/src/services/sandbox-manager.ts`
- [ ] Update any remaining references in `apps/api/` that imported from sandbox-manager — there should be none after queue and turn-processor are moved

## T5. Move daemon-event Route

- [ ] Copy `apps/api/src/routes/daemon-event.ts` to `apps/execution/src/routes/daemon-event.ts`
- [ ] Mount the route in `apps/execution/src/app.ts` (before any auth middleware — same pattern as original)
- [ ] Remove `apps/api/src/routes/daemon-event.ts`
- [ ] Remove daemon-event route mount from `apps/api/src/app.ts` (or `index.ts`)
- [ ] Update `EXECUTION_ENGINE_URL` in API server config so WebSocket broadcasts and status updates still flow correctly
- [ ] Update callback URL in `apps/api/src/lib/gateway-client.ts` — result delivery should POST to `EXECUTION_ENGINE_URL/api/daemon-event` not `API_URL/api/daemon-event`

## T6. Add pg LISTEN Handlers (replace polling triggers)

- [ ] In `apps/execution/src/index.ts` — subscribe to `execution_engine:task_queued` channel via E39's listener infrastructure
- [ ] On notification: call `queueProcessor.triggerImmediate()` to skip waiting for next poll interval
- [ ] Subscribe to `execution_engine:turn_pending` channel
- [ ] On notification: call `turnProcessor.triggerImmediate()`
- [ ] This replaces the need for API server to directly call processor methods — decoupled via pg NOTIFY

## T7. Clean Up API Server

- [ ] Remove queue processor import and instantiation from `apps/api/src/index.ts`
- [ ] Remove turn processor import and instantiation from `apps/api/src/index.ts`
- [ ] Remove daemon-event route from `apps/api/src/app.ts`
- [ ] Remove `@fennec/daemon/runtime` and `@fennec/daemon/shared` imports from `apps/api/` (no longer needed)
- [ ] Remove `DAEMON_SOCKET_PATH` and `DAEMON_SECRET` from `apps/api/.env.example` (move to `apps/execution/.env.example`)
- [ ] Run `pnpm typecheck` to verify no broken imports in `apps/api/`

## T8. Verify End-to-End in Dev

- [ ] Start all services: `pnpm dev` (api-server :8889, execution-engine :8891, gateway :8890)
- [ ] Create a task via API, verify execution engine picks it up and dispatches to gateway
- [ ] Verify daemon-event callback reaches execution engine (not API server)
- [ ] Verify WebSocket broadcasts still flow from execution engine → API server → client (if execution engine PGs api_server channels, api-server broadcasts)

---

Total Estimate: 4 days
