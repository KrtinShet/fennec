# E39-S04 Acceptance Criteria

- [ ] No `refetchInterval` configurations remain in `apps/web/src/api/*.ts` files — verified by `grep -r "refetchInterval" apps/web/src/api/` returning no matches (excluding `// TODO` comments)
- [ ] `apps/web/src/lib/query-invalidation.ts` exists with `handleQueryInvalidation()` and `invalidateConversation()` helpers
- [ ] When an agent sends a message, the frontend chat UI updates without any manual refresh — verified by observing WebSocket frames in browser DevTools showing `query_invalidation` message
- [ ] Browser DevTools Network tab shows no polling requests (no repeated identical GETs at 2-second intervals)
- [ ] Task status changes propagate to the task list in the frontend within 1 second of the DB update — verified by timing a task status change and measuring UI update
- [ ] Sandbox status badge (provisioning → running) updates in real-time on `ExecutionContextPanel` without page refresh
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (no broken Vitest hook tests due to missing `refetchInterval`)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
