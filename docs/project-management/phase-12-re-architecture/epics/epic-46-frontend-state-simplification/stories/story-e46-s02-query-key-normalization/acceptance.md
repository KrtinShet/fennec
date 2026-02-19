# E46-S02 Acceptance Criteria

- [x] `apps/web/src/api/query-keys.ts` exists with typed factory functions
- [x] All domains have factory keys: workspace, project, thread, message, task, sprint, cost, billing, activity, dashboard
- [x] Zero raw string-array query keys remain in `apps/web/src/api/*.ts` files
- [x] Mutation invalidations use hierarchical factory keys
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
