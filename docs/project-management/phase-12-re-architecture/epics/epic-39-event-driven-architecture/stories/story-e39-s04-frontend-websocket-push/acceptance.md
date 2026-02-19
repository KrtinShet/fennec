# E39-S04 Acceptance Criteria

- [x] No `refetchInterval` configurations remain in `apps/web/src/api/*.ts` files — verified by `grep -r "refetchInterval" apps/web/src/api/` returning no matches (excluding `// TODO` comments)
- [x] `apps/web/src/lib/query-invalidation.ts` exists with `handleQueryInvalidation()` and `invalidateConversation()` helpers
- [x] When an agent sends a message, the frontend chat UI updates without any manual refresh — verified by observing WebSocket frames in browser DevTools showing `query_invalidation` message
- [x] Browser DevTools Network tab shows no polling requests (no repeated identical GETs at 2-second intervals)
- [x] Task status changes propagate to the task list in the frontend within 1 second of the DB update — verified by timing a task status change and measuring UI update
- [x] Sandbox status badge (provisioning → running) updates in real-time on `ExecutionContextPanel` without page refresh
- [x] `pnpm typecheck` passes
- [x] `pnpm test` passes (no broken Vitest hook tests due to missing `refetchInterval`)

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
