# E38-S02 Task Breakdown

## T1. Add service types to `apps/api/src/services/types.ts`

- [x] Add `CreateExecutionContextOptions` interface: `{ workspaceId, projectId?, conversationId?, headless?, provider?, repositoryUrl?, branch?, githubToken?, agentCredentials?, envVars? }`
- [x] Add `ExecutionContextResult` interface: `{ id, workspaceId, projectId, status, sandboxId, sandboxProvider, sessionId, daemonToken, headless, createdAt }`
- [x] Add `GetOrCreateExecutionContextOptions` interface extending `CreateExecutionContextOptions` with `existingContextId?`
- [x] Update `GetOrCreateSandboxForThreadOptions` (currently in types.ts line ~20) — keep it for backward compat during migration, add deprecation JSDoc comment

## T2. Implement `apps/api/src/services/execution-context.ts`

- [x] Implement `createExecutionContext({ db, workspaceId, projectId?, conversationId?, headless? })` — inserts into `execution_context` table with status `idle`; if `conversationId` provided, also inserts into `conversation_execution` as `primary` role
- [x] Implement `getExecutionContextById({ db, id })` — throws `NotFoundError` if not found
- [x] Implement `getExecutionContextsForConversation({ db, conversationId })` — joins `conversation_execution` and returns all linked contexts ordered by `createdAt`
- [x] Implement `getPrimaryExecutionContext({ db, conversationId })` — returns the execution context with `role = 'primary'` for a given conversation
- [x] Implement `updateExecutionContextStatus({ db, id, status, sandboxId?, sandboxStatus?, sessionId?, daemonToken? })` — partial update for status tracking
- [x] Implement `acquireExecutionLock({ db, id, userId })` — mirrors `acquireLock` from `apps/api/src/services/thread.ts:50` but operates on `execution_context` table
- [x] Implement `releaseExecutionLock({ db, id, userId, isAdmin? })` — mirrors `releaseLock` from `apps/api/src/services/thread.ts:93`
- [x] Implement `archiveExecutionContext({ db, id })` — sets status to `archived`
- [x] Implement `deleteExecutionContext({ db, id })` — hard delete, cascade removes `conversation_execution` rows

## T3. Create `apps/api/src/routes/execution-context.ts`

- [x] `GET /api/execution-contexts/:id` — return single context (guarded by `authMiddleware`, verify `workspaceId` matches session)
- [x] `GET /api/conversations/:conversationId/execution-contexts` — list all contexts for a conversation
- [x] `POST /api/conversations/:conversationId/execution-contexts` — create new parallel execution context (body: `{ provider?, repositoryUrl?, branch?, headless? }`)
- [x] `PATCH /api/execution-contexts/:id` — update status (admin/internal use)
- [x] `DELETE /api/execution-contexts/:id` — archive or hard delete
- [x] Mount route in `apps/api/src/index.ts` after `authMiddleware`

## T4. Refactor `apps/api/src/services/sandbox-manager.ts`

- [x] Add `getOrCreateSandboxForExecutionContext(options: GetOrCreateExecutionContextOptions)` function that mirrors `getOrCreateSandboxForThread` (line 26) but reads/writes `execution_context` table instead of `thread`
- [x] Update `updateSandboxStatus` helper to accept either `threadId` or `executionContextId` (use discriminated union param)
- [x] Keep `getOrCreateSandboxForThread` intact for backward compatibility — add deprecation JSDoc
- [x] Ensure `FOR UPDATE` transaction lock targets `execution_context` row instead of `thread` row

## T5. Update `apps/api/src/services/queue.ts` to use execution context

- [x] In `executeTask()` (around line 80+), after retrieving the task row, call `getOrCreateExecutionContext` to get or create an `execution_context` linked to the task's `threadId` conversation
- [x] Write sandbox state (sandboxId, sandboxStatus, sessionId, daemonToken) to `execution_context` table via `updateExecutionContextStatus` — no longer write to `thread.sandboxId` or `thread.daemonToken`
- [x] Write lock (lockedBy, lockType, lockedAt) to `execution_context` table via `acquireExecutionLock` — no longer write to `thread.lockedBy`
- [x] In the `finally` block, call `releaseExecutionLock` on the `execution_context` row

## T6. Write unit tests for execution-context service

- [x] Create `apps/api/src/__tests__/execution-context.test.ts`
- [x] Test `createExecutionContext` creates row and `conversation_execution` junction row when `conversationId` provided
- [x] Test `createExecutionContext` with `headless: true` creates row with no `conversation_execution` row
- [x] Test `acquireExecutionLock` / `releaseExecutionLock` round-trip
- [x] Test `getExecutionContextsForConversation` returns parallel contexts in order
- [x] Run `pnpm --filter api test` to confirm all pass

---

Total Estimate: 2.5 days
