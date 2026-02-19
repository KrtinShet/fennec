# E41-S03 Acceptance Criteria

- [x] `apps/worker/` exists as a buildable pnpm workspace package
- [x] `apps/worker/src/jobs/context-compiler.ts` contains `createCompileContextHandler()` (job handler factory)
- [x] `apps/worker/src/jobs/cost-calculator.ts` contains `createCostCalculatorHandler()`
- [x] Execution engine does NOT call `compileContext()` directly — calls `compileContextOrDelegate()` which checks cache first
- [x] Worker sends `execution_engine:context_ready` on compile completion; `context_compiling` status deferred (no schema migration needed for incremental approach)
- [x] Worker subscribes to `worker:compile_context` and `worker:calculate_cost` pg channels
- [x] Worker cost calculation infrastructure ready; daemon-event delegation wired in E41-S04 (incremental approach)
- [x] `apps/api/src/services/context-compiler.ts` retained for monolith mode backward compatibility
- [x] Job runner processes up to `maxConcurrentJobs` in parallel with buffer-based semaphore control
- [x] Job failures trigger `{requester}:job_failed` pg notifications
- [x] `pnpm typecheck` passes
- [x] `pnpm build` succeeds for `@fennec/worker`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
