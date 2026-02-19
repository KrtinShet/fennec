# E46-S04 Acceptance Criteria

- [ ] Single `useGetTasks` / `useSprintTasks` hooks are the sole task data sources
- [ ] `use-live-task-stream.ts` writes updates directly to React Query cache
- [ ] No component maintains a local useState for task arrays
- [ ] Task status changes stream in real-time without duplication
- [ ] Sprint-scoped task views filter correctly
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
