# E46-S07 Acceptance Criteria

- [x] Every WebSocket event type is mapped to a specific cache operation (setQueryData or invalidateQueries)
- [x] Streaming messages appear in real-time without full query refetch
- [x] Task status changes from agent execution update the task board in real-time
- [x] Thread status changes are reflected immediately across all views
- [x] No `refetchInterval` remains on queries that have real-time WebSocket coverage
- [x] `use-realtime-events.ts` maintains no local useState — pure dispatch layer
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
