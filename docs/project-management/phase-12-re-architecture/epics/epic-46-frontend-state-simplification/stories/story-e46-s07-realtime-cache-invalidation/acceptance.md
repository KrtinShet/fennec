# E46-S07 Acceptance Criteria

- [ ] Every WebSocket event type is mapped to a specific cache operation (setQueryData or invalidateQueries)
- [ ] Streaming messages appear in real-time without full query refetch
- [ ] Task status changes from agent execution update the task board in real-time
- [ ] Thread status changes are reflected immediately across all views
- [ ] No `refetchInterval` remains on queries that have real-time WebSocket coverage
- [ ] `use-realtime-events.ts` maintains no local useState — pure dispatch layer
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
