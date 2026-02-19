# E46-S03 Acceptance Criteria

- [x] Single `useThreadMessages` hook is the sole message data source for all thread components
- [x] `use-thread-stream.ts` writes stream data directly to React Query cache via `setQueryData`
- [x] No component maintains a local useState for message arrays
- [x] Messages stream in real-time without flicker or duplication
- [x] Switching threads clears old messages and loads new ones correctly
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
