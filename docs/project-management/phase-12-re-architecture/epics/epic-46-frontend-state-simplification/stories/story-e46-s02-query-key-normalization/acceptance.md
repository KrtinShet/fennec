# E46-S02 Acceptance Criteria

- [ ] `apps/web/src/api/query-keys.ts` exists with typed factory functions
- [ ] All domains have factory keys: workspace, project, thread, message, task, sprint, cost, billing, activity, dashboard
- [ ] Zero raw string-array query keys remain in `apps/web/src/api/*.ts` files
- [ ] Mutation invalidations use hierarchical factory keys
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
