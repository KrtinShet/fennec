# E38-S03 Acceptance Criteria

- [ ] `apps/api/src/services/conversation.ts` exists with no sandbox/lock column references
- [ ] `apps/api/src/services/thread.ts` re-exports all original function names with `@deprecated` JSDoc
- [ ] Existing API paths (`GET /api/projects/:projectId/threads`) still return correct data — verified with curl
- [ ] New canonical paths (`GET /api/projects/:projectId/conversations`) also work and return same data
- [ ] Turn processor reads `agentType`/`agentModel` from `conversation` table and sandbox state from `execution_context` table (verified by adding a log statement and checking output)
- [ ] Daemon event service looks up `daemonToken` on `execution_context` table — verified by triggering a test task run and checking logs
- [ ] WebSocket broadcasts use `conversation:${conversationId}` channel name — verified in browser DevTools WebSocket frames
- [ ] `pnpm typecheck` passes with no errors
- [ ] All 275+ existing tests still pass (`pnpm test`)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
