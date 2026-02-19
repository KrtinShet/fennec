# E41-S02 Task Breakdown

## T1. Scaffold Execution Engine App

- [x] Create `apps/execution/` directory with `package.json` (`@fennec/execution-engine`)
- [x] Add `apps/execution` to `pnpm-workspace.yaml` workspaces array
- [x] Add `apps/execution` to `turbo.json` pipeline
- [x] Create `apps/execution/tsconfig.json` extending root `tsconfig.json`
- [x] Create `apps/execution/src/index.ts` — entry point: connects DB, starts Hono server on `EXECUTION_PORT` (default 8891), starts queue processor and turn processor
- [x] Create `apps/execution/src/app.ts` — Hono app with `/api/daemon-event` route and `/health` endpoint
- [ ] Add execution engine to `pnpm dev` script in root `package.json`

## T2. Move Queue Service

- [x] Copy `apps/api/src/services/queue.ts` to `apps/execution/src/services/queue.ts`
- [x] Update all relative imports to use package imports (`@fennec/db`, `@fennec/sandbox`, etc.)
- [x] Replace `writeToUnixSocket` calls with `gatewayClient.sendExecutionRequest()` from `apps/execution/src/lib/gateway-client.ts` (same client pattern as E40-S02)
- [x] Verify `ThreadQueueProcessor` still functions: `start()`, `stop()`, `tick()`, `processWorkspace()`, `claimTasks()`, `executeTask()`
- [ ] Remove `apps/api/src/services/queue.ts` — delete the file (deferred: kept for monolith mode)
- [ ] Remove `ThreadQueueProcessor` import from `apps/api/src/index.ts` (deferred: conditional via FENNEC_DEPLOYMENT_MODE)

## T3. Move Turn Processor Service

- [x] Copy `apps/api/src/services/turn-processor.ts` to `apps/execution/src/services/turn-processor.ts`
- [x] Update imports — replace `writeToUnixSocket` with gateway client call
- [x] Verify `TurnProcessor` still functions: `start()`, `stop()`, `triggerImmediate()`, `tick()`, `dispatchTurn()`
- [ ] Remove `apps/api/src/services/turn-processor.ts` (deferred: kept for monolith mode)
- [ ] Remove `TurnProcessor` instantiation from `apps/api/src/index.ts` (deferred: conditional via FENNEC_DEPLOYMENT_MODE)

## T4. Move Sandbox Manager

- [x] Copy `apps/api/src/services/sandbox-manager.ts` to `apps/execution/src/services/sandbox-manager.ts`
- [x] Update imports to use local execution engine types + package imports
- [x] Verify all functions work: `getOrCreateSandboxForThread()`, `updateSandboxStatus()`, `hibernateIdleSandboxes()`
- [ ] Remove `apps/api/src/services/sandbox-manager.ts` (deferred: kept for monolith mode)
- [ ] Update any remaining references in `apps/api/` that imported from sandbox-manager — there should be none after queue and turn-processor are moved

## T5. Move daemon-event Route

- [x] Copy `apps/api/src/routes/daemon-event.ts` to `apps/execution/src/routes/daemon-event.ts`
- [x] Mount the route in `apps/execution/src/app.ts` (before any auth middleware — same pattern as original)
- [ ] Remove `apps/api/src/routes/daemon-event.ts` (deferred: kept for monolith mode and proxy target)
- [ ] Remove daemon-event route mount from `apps/api/src/app.ts` (deferred: execution engine proxies to API)
- [ ] Update `EXECUTION_ENGINE_URL` in API server config so WebSocket broadcasts and status updates still flow correctly
- [ ] Update callback URL in `apps/api/src/lib/gateway-client.ts` — result delivery should POST to `EXECUTION_ENGINE_URL/api/daemon-event` not `API_URL/api/daemon-event`

## T6. Add pg LISTEN Handlers (replace polling triggers)

- [x] In `apps/execution/src/index.ts` — queue/turn processors subscribe to task_queued/turn_created events via event bus in their start() methods
- [ ] Add dedicated `execution_engine:task_queued` channel: call `queueProcessor.triggerImmediate()` (future: requires adding channel to event type system)
- [ ] Subscribe to `execution_engine:turn_pending` channel (future: requires adding channel to event type system)
- [x] This replaces the need for API server to directly call processor methods — decoupled via pg NOTIFY

## T7. Clean Up API Server

- [x] Remove queue processor import and instantiation from `apps/api/src/index.ts` — conditional: only starts in monolith mode (`FENNEC_DEPLOYMENT_MODE=monolith`)
- [x] Remove turn processor import and instantiation from `apps/api/src/index.ts` — conditional: only starts in monolith mode
- [ ] Remove daemon-event route from `apps/api/src/app.ts` (deferred: kept as proxy target)
- [ ] Remove `@fennec/daemon/runtime` and `@fennec/daemon/shared` imports from `apps/api/` (deferred: still needed for monolith mode)
- [x] Remove `DAEMON_SOCKET_PATH` and `DAEMON_SECRET` from `apps/api/.env.example` (move to `apps/execution/.env.example`) — created `apps/execution/.env.example`
- [x] Run `pnpm typecheck` to verify no broken imports in `apps/api/`

## T8. Verify End-to-End in Dev

- [ ] Start all services: `pnpm dev` (api-server :8889, execution-engine :8891, gateway :8890)
- [ ] Create a task via API, verify execution engine picks it up and dispatches to gateway
- [ ] Verify daemon-event callback reaches execution engine (not API server)
- [ ] Verify WebSocket broadcasts still flow from execution engine → API server → client (if execution engine PGs api_server channels, api-server broadcasts)

---

Total Estimate: 4 days

## Implementation Notes

**Incremental approach**: Using `FENNEC_DEPLOYMENT_MODE=monolith` as safety net:

- API server keeps all execution services but only starts them when mode is `monolith` (default)
- Execution engine has standalone copies of all services and always starts them
- Daemon-event route in execution engine proxies to API server (service has deep API dependencies)
- Files NOT deleted from API to allow both modes to coexist during transition
- To switch to microservice mode: set `FENNEC_DEPLOYMENT_MODE=microservice` in API server env
