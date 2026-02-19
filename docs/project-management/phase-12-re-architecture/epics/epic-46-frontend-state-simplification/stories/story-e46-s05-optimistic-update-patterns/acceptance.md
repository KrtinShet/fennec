# E46-S05 Acceptance Criteria

- [ ] Task status changes reflect instantly in the UI before API response
- [ ] Message sends appear immediately in chat with a pending indicator
- [ ] Thread archive/complete/delete actions update the list instantly
- [ ] Failed mutations roll back cleanly with no stale optimistic data in cache
- [ ] Concurrent mutations (e.g., two rapid status changes) resolve correctly
- [ ] Unit tests cover optimistic update + rollback for task, message, and thread actions
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
