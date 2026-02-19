# E46-S06 Acceptance Criteria

- [x] `<DataBoundary>` component exists and is used on all primary pages
- [x] Loading skeletons display during data fetch with no layout shift
- [x] Error fallback displays on query failure with a working retry button
- [x] No manual `if (isLoading)` / `if (error)` patterns remain in migrated components
- [x] Next.js `loading.tsx` and `error.tsx` files exist for primary route segments
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
