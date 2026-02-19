# E46-S04 Acceptance Criteria

- [x] Single `useGetTasks` / `useSprintTasks` hooks are the sole task data sources
- [x] `use-live-task-stream.ts` writes updates directly to React Query cache
- [x] No component maintains a local useState for task arrays
- [x] Task status changes stream in real-time without duplication
- [x] Sprint-scoped task views filter correctly
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
