# E38-S04 Acceptance Criteria

- [ ] `apps/web/src/api/conversation.ts` exists with all 7 hooks following the `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern via `useMemo`
- [ ] `apps/web/src/api/execution-context.ts` exists with 3 hooks
- [ ] Chat UI loads and displays conversations without visible changes to user experience
- [ ] Sending a message dispatches to `POST /api/projects/:projectId/conversations/:id/dispatch` — verified in browser Network tab
- [ ] WebSocket frames show `conversation:` channel name instead of `thread:` — verified in browser DevTools
- [ ] `ExecutionContextPanel` renders with at least one execution context card when a task has run
- [ ] "Add parallel agent" button creates a new execution context visible in the panel within 2 seconds
- [ ] `apps/web/src/types/chat.ts` exports `Conversation` and `ExecutionContext` types
- [ ] `ExtendedThread` type alias still exists (no broken imports in existing components)
- [ ] `pnpm typecheck` passes with no errors
- [ ] `pnpm test` passes (all Vitest unit tests)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
