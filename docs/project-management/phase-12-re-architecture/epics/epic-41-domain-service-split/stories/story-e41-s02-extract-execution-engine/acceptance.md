# E41-S02 Acceptance Criteria

- [ ] `apps/execution/` exists as a buildable pnpm workspace package
- [ ] `apps/execution/src/services/queue.ts` contains `ThreadQueueProcessor` (moved from api)
- [ ] `apps/execution/src/services/turn-processor.ts` contains `TurnProcessor` (moved from api)
- [ ] `apps/execution/src/services/sandbox-manager.ts` contains `getOrCreateSandboxForThread()` (moved from api)
- [ ] `apps/execution/src/routes/daemon-event.ts` handles execution callbacks (moved from api)
- [ ] `apps/api/src/services/queue.ts` does NOT exist
- [ ] `apps/api/src/services/turn-processor.ts` does NOT exist
- [ ] `apps/api/src/services/sandbox-manager.ts` does NOT exist
- [ ] `apps/api/src/routes/daemon-event.ts` does NOT exist
- [ ] `apps/api/` has no imports from `@fennec/daemon/runtime` or `@fennec/daemon/shared`
- [ ] pg LISTEN handlers for `execution_engine:task_queued` and `execution_engine:turn_pending` are active
- [ ] End-to-end task execution works: create task → execution engine picks up → gateway dispatches → callback received → DB updated
- [ ] `pnpm typecheck` passes across all packages
- [ ] `pnpm build` succeeds for both `@fennec/api` and `@fennec/execution-engine`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
