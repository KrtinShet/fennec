# E38-S04 Acceptance Criteria

- [x] `apps/web/src/api/conversation.ts` exists with all 7 hooks following the `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern via `useMemo`
- [x] `apps/web/src/api/execution-context.ts` exists with 3 hooks
- [x] Chat UI loads and displays conversations without visible changes to user experience
- [x] Sending a message dispatches to `POST /api/projects/:projectId/conversations/:id/dispatch` — verified in browser Network tab
- [ ] WebSocket frames show `conversation:` channel name instead of `thread:` — verified in browser DevTools
- [x] `ExecutionContextPanel` renders with at least one execution context card when a task has run
- [x] "Add parallel agent" button creates a new execution context visible in the panel within 2 seconds
- [x] `apps/web/src/types/chat.ts` exports `Conversation` and `ExecutionContext` types
- [x] `ExtendedThread` type alias still exists (no broken imports in existing components)
- [x] `pnpm typecheck` passes with no errors
- [x] `pnpm test` passes (all Vitest unit tests)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
