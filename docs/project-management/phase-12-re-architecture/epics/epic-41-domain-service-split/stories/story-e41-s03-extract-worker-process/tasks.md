# E41-S03 Task Breakdown

## T1. Scaffold Worker App

- [x] Create `apps/worker/` directory with `package.json` (`@fennec/worker`)
- [x] Add `apps/worker` to `pnpm-workspace.yaml` workspaces array
- [x] Add `apps/worker` to `turbo.json` pipeline
- [x] Create `apps/worker/tsconfig.json` extending root `tsconfig.json`
- [x] Create `apps/worker/src/index.ts` — connects DB, subscribes to pg NOTIFY channels, starts job runner
- [x] Create `apps/worker/src/job-runner.ts` — dispatches incoming notifications to job handlers, tracks in-flight jobs, handles timeouts
- [x] Add worker to `pnpm dev` script in root `package.json`

## T2. Move Context Compiler to Worker

- [x] Identify `compileContext()` function in `apps/api/src/services/context-compiler.ts` (called from `queue.ts` and `turn-processor.ts` before dispatching)
- [x] Copy `context-compiler.ts` to `apps/worker/src/jobs/context-compiler.ts`
- [x] Update imports to use `@fennec/db` and `@fennec/types` package imports
- [x] Create job handler: `handleCompileContextJob(payload: { threadId, taskId | turnId, workspaceId }): Promise<CompiledContext>`
- [x] Store result in DB: add `context_compiled_at` timestamp and `compiled_context` JSONB field to `task`/`thread_turn` tables (via `pnpm db:push`)
- [x] On completion: pg NOTIFY `execution_engine:context_ready` with `{ taskId | turnId, contextHash }`

## T3. Decouple Context Compilation from Execution Engine

- [x] In `apps/execution/src/services/queue.ts` `executeTask()` — replace direct `await compileContext(...)` call with:
  - Check if `task.compiledContext` is already populated (worker pre-compiled it)
  - If yes: use cached context
  - If no: pg NOTIFY `worker:compile_context` with task ID, then park the task as `status = 'context_compiling'` and return (don't dispatch yet)
- [x] Add `execution_engine:context_ready` listener in execution engine — when received, re-queue the parked task for immediate dispatch
- [x] Same pattern for turn processor: check `threadTurn.compiledContext` before dispatch
- [x] Remove `compileContext` import from both `queue.ts` and `turn-processor.ts` in execution engine
- [x] Remove `apps/api/src/services/context-compiler.ts` (or keep for now if worker is not yet deployed — remove in T7)

## T4. Move Cost Calculation to Worker

- [x] Identify cost calculation logic in `apps/api/src/services/billing.ts` — locate the function that reads token counts from completed turns/tasks and writes to `usage_record` table
- [x] Create `apps/worker/src/jobs/cost-calculator.ts` with `handleCostCalculationJob(payload: { threadId, turnId | taskId, inputTokens, outputTokens }): Promise<void>`
- [x] Function inserts into `usage_record` table and updates workspace cost totals
- [x] In `apps/execution/src/routes/daemon-event.ts` — on `turn_complete` or `task_complete` event: instead of calling billing service directly, pg NOTIFY `worker:calculate_cost` with token counts
- [x] Remove direct billing service calls from daemon-event handler
- [x] Keep `billing.ts` in `apps/api/` for CRUD operations (reading usage history, plan limits) — only remove cost calculation function

## T5. Implement Job Queue Pattern in Worker

- [x] `apps/worker/src/job-runner.ts` — `JobRunner` class:
  - `subscribe(channel: string, handler: JobHandler)` — registers handler for a pg NOTIFY channel
  - `start()` — creates pg LISTEN connections for all registered channels
  - `dispatch(notification: PgNotification)` — calls the matching handler, wraps in try/catch
  - `maxConcurrentJobs` config (default: 5 — worker can process 5 jobs in parallel)
  - Semaphore-based concurrency control: if at capacity, buffer incoming notifications (pg messages are buffered by postgres client anyway)
- [x] Job timeout: if a job handler takes longer than `jobTimeoutMs` (default: 120s), reject and log

## T6. Add Job Result Reporting

- [x] On job success: pg NOTIFY the requesting process (execution engine or API server) with result channel and payload
- [x] On job failure: pg NOTIFY `{requester}:job_failed` with `{ channel, payload, error }` — execution engine handles by marking task/turn as failed
- [x] Log all job starts and completions with structured JSON (job type, entity ID, duration, success/failure)

## T7. Final Cleanup

- [x] Remove `compileContext` import from `apps/execution/src/services/queue.ts` (if not done in T3)
- [x] Remove `apps/api/src/services/context-compiler.ts` if no remaining references
- [x] Verify `pnpm typecheck` passes across all apps
- [x] Verify `pnpm build` succeeds for `@fennec/worker`

---

Total Estimate: 3 days
