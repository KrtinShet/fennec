# E46-S03 Acceptance Criteria

- [ ] Single `useThreadMessages` hook is the sole message data source for all thread components
- [ ] `use-thread-stream.ts` writes stream data directly to React Query cache via `setQueryData`
- [ ] No component maintains a local useState for message arrays
- [ ] Messages stream in real-time without flicker or duplication
- [ ] Switching threads clears old messages and loads new ones correctly
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
