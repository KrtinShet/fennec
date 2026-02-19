# E46-S04 Task Breakdown

## T1. Audit current task state usage

- [ ] Map all components consuming `useGetTasks` and track which maintain local task state via useState
- [ ] Map how `use-live-task-stream.ts` maintains parallel task state and how it diverges from query cache
- [ ] Identify task filter/sort state that should remain local vs. move to URL params

## T2. Refactor use-live-task-stream to write to query cache

- [ ] Modify `use-live-task-stream.ts` to use `queryClient.setQueryData` for incoming task status updates
- [ ] Ensure task status changes from WebSocket update the correct `["tasks", projectId]` cache entry
- [ ] Remove any local useState that previously held task arrays or status maps

## T3. Create useSprintTasks hook

- [ ] Add `useSprintTasks(sprintId)` hook in `apps/web/src/api/task.ts` with proper query key
- [ ] Support filter parameters (status, priority, assignee)
- [ ] Ensure proper cache relationship: invalidating project tasks also invalidates sprint-scoped queries

## T4. Migrate task components

- [ ] Update task board/list components to consume query hooks exclusively
- [ ] Remove local task state (useState for task arrays) in kanban and list views
- [ ] Verify drag-and-drop task reordering still works with cache-driven state
- [ ] Test real-time task status updates from agent execution

---

Total Estimate: 6 hours (1.5 days)
