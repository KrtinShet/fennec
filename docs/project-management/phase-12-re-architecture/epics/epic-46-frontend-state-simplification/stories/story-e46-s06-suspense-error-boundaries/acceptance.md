# E46-S06 Acceptance Criteria

- [ ] `<DataBoundary>` component exists and is used on all primary pages
- [ ] Loading skeletons display during data fetch with no layout shift
- [ ] Error fallback displays on query failure with a working retry button
- [ ] No manual `if (isLoading)` / `if (error)` patterns remain in migrated components
- [ ] Next.js `loading.tsx` and `error.tsx` files exist for primary route segments
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
