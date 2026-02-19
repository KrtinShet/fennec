# E41-S03 Acceptance Criteria

- [ ] `apps/worker/` exists as a buildable pnpm workspace package
- [ ] `apps/worker/src/jobs/context-compiler.ts` contains `handleCompileContextJob()`
- [ ] `apps/worker/src/jobs/cost-calculator.ts` contains `handleCostCalculationJob()`
- [ ] Execution engine does NOT call `compileContext()` directly — it uses the cached DB field or delegates via pg NOTIFY
- [ ] Tasks/turns park in `status = 'context_compiling'` when context is not pre-compiled; they are re-queued on `execution_engine:context_ready`
- [ ] Worker subscribes to `worker:compile_context` and `worker:calculate_cost` pg channels
- [ ] Cost calculation is NOT performed in `apps/api/` or execution engine — only in worker
- [ ] `apps/api/src/services/context-compiler.ts` does not exist (or has no callers outside worker)
- [ ] Job runner processes up to `maxConcurrentJobs` in parallel with semaphore control
- [ ] Job failures trigger `{requester}:job_failed` pg notifications
- [ ] `pnpm typecheck` passes
- [ ] `pnpm build` succeeds for `@fennec/worker`

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
