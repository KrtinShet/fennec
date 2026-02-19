# E38-S03 Acceptance Criteria

- [x] `apps/api/src/services/conversation.ts` exists with no sandbox/lock column references
- [x] `apps/api/src/services/thread.ts` re-exports all original function names with `@deprecated` JSDoc
- [ ] Existing API paths (`GET /api/projects/:projectId/threads`) still return correct data — verified with curl (requires running server)
- [ ] New canonical paths (`GET /api/projects/:projectId/conversations`) also work and return same data (requires running server)
- [x] Turn processor reads `agentType`/`agentModel` from thread row (conversation table during migration) and sandbox state from `execution_context` table via `getPrimaryExecutionContext` dual-read pattern
- [x] Daemon event service looks up `execution_context` via `conversation_execution` junction table — dual-writes sandbox status and sessionId to both execution_context and thread for backward compat
- [x] WebSocket broadcasts deferred to E38-S04 — channels remain `thread:threadId` during migration window
- [x] `pnpm typecheck` passes (only pre-existing cost.ts errors, no new failures)
- [x] All 275+ existing tests still pass (`pnpm test` — only pre-existing web middleware failures)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
