# E46-S02 Task Breakdown

## T1. Design query key factory

- [x] Audit all existing query keys across `apps/web/src/api/*.ts` (currently ad-hoc strings like `["threads", projectId]`)
- [x] Design hierarchical key structure: `queryKeys.threads.list(projectId)`, `queryKeys.threads.detail(threadId)`, etc.
- [x] Define invalidation hierarchy: workspace > project > thread > message, workspace > project > task, etc.

## T2. Implement query key factory

- [x] Create `apps/web/src/api/query-keys.ts` with typed factory functions for all domains
- [x] Export key factories for: workspace, project, thread, message, task, sprint, cost, billing, activity, dashboard, and all other domains
- [x] Add JSDoc comments explaining the invalidation hierarchy

## T3. Migrate all hooks to factory keys

- [x] Update `thread.ts` hooks to use `queryKeys.threads.*` instead of inline string arrays
- [x] Update `task.ts` hooks to use `queryKeys.tasks.*`
- [x] Update `workspace.ts`, `project.ts`, `sprint.ts`, and remaining hook files
- [x] Update all mutation `onSuccess` invalidation calls to use factory keys with proper hierarchy

## T4. Add type safety for query keys

- [x] Ensure factory return types are `readonly` tuples for exact matching
- [x] Add tests verifying key uniqueness and hierarchy correctness
- [x] Verify no orphaned string-based keys remain (grep for raw `queryKey: [` patterns)

---

Total Estimate: 6 hours (1.5 days)
