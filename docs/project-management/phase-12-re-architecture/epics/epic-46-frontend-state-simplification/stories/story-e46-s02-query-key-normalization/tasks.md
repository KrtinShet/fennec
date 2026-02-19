# E46-S02 Task Breakdown

## T1. Design query key factory

- [ ] Audit all existing query keys across `apps/web/src/api/*.ts` (currently ad-hoc strings like `["threads", projectId]`)
- [ ] Design hierarchical key structure: `queryKeys.threads.list(projectId)`, `queryKeys.threads.detail(threadId)`, etc.
- [ ] Define invalidation hierarchy: workspace > project > thread > message, workspace > project > task, etc.

## T2. Implement query key factory

- [ ] Create `apps/web/src/api/query-keys.ts` with typed factory functions for all domains
- [ ] Export key factories for: workspace, project, thread, message, task, sprint, cost, billing, activity, dashboard, and all other domains
- [ ] Add JSDoc comments explaining the invalidation hierarchy

## T3. Migrate all hooks to factory keys

- [ ] Update `thread.ts` hooks to use `queryKeys.threads.*` instead of inline string arrays
- [ ] Update `task.ts` hooks to use `queryKeys.tasks.*`
- [ ] Update `workspace.ts`, `project.ts`, `sprint.ts`, and remaining hook files
- [ ] Update all mutation `onSuccess` invalidation calls to use factory keys with proper hierarchy

## T4. Add type safety for query keys

- [ ] Ensure factory return types are `readonly` tuples for exact matching
- [ ] Add tests verifying key uniqueness and hierarchy correctness
- [ ] Verify no orphaned string-based keys remain (grep for raw `queryKey: [` patterns)

---

Total Estimate: 6 hours (1.5 days)
