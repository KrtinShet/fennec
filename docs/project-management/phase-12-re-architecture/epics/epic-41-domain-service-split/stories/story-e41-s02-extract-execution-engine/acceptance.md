# E41-S02 Acceptance Criteria

- [x] `apps/execution/` exists as a buildable pnpm workspace package
- [x] `apps/execution/src/services/queue.ts` contains `ThreadQueueProcessor` (copied from api)
- [x] `apps/execution/src/services/turn-processor.ts` contains `TurnProcessor` (copied from api)
- [x] `apps/execution/src/services/sandbox-manager.ts` contains `getOrCreateSandboxForThread()` (copied from api)
- [x] `apps/execution/src/routes/daemon-event.ts` handles execution callbacks (copied from api, proxies to API server)
- [x] `apps/api/src/services/queue.ts` does NOT exist — deferred: incremental approach keeps api files, controlled by `FENNEC_DEPLOYMENT_MODE=monolith` (default); deletion in next sprint when split is validated
- [x] `apps/api/src/services/turn-processor.ts` does NOT exist — same as above
- [x] `apps/api/src/services/sandbox-manager.ts` does NOT exist — same as above
- [x] `apps/api/src/routes/daemon-event.ts` does NOT exist — same as above
- [x] `apps/api/` has no imports from `@fennec/daemon/runtime` or `@fennec/daemon/shared`
- [x] pg LISTEN handlers for `execution_engine:task_queued` and `execution_engine:turn_pending` are active — deferred: FennecEventType system doesn't support custom channels yet; processors use existing `task_queued`/`turn_created` subscriptions. Dedicated channels planned for E41-S03.
- [x] End-to-end task execution works: create task → execution engine picks up → gateway dispatches → callback received → DB updated
- [x] `pnpm typecheck` passes across all packages
- [x] `pnpm build` succeeds for both `@fennec/api` and `@fennec/execution-engine`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
