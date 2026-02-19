# E46-S04 Task Breakdown

## T1. Audit current task state usage

- [x] Map all components consuming `useGetTasks` and track which maintain local task state via useState
- [x] Map how `use-live-task-stream.ts` maintains parallel task state and how it diverges from query cache
- [x] Identify task filter/sort state that should remain local vs. move to URL params

## T2. Refactor use-live-task-stream to write to query cache

- [x] Modify `use-live-task-stream.ts` to use `queryClient.setQueryData` for incoming task status updates
- [x] Ensure task status changes from WebSocket update the correct `["tasks", projectId]` cache entry
- [x] Remove any local useState that previously held task arrays or status maps

## T3. Create useSprintTasks hook

- [x] Add `useSprintTasks(sprintId)` hook in `apps/web/src/api/task.ts` with proper query key
- [x] Support filter parameters (status, priority, assignee)
- [x] Ensure proper cache relationship: invalidating project tasks also invalidates sprint-scoped queries

## T4. Migrate task components

- [x] Update task board/list components to consume query hooks exclusively
- [x] Remove local task state (useState for task arrays) in kanban and list views
- [x] Verify drag-and-drop task reordering still works with cache-driven state
- [x] Test real-time task status updates from agent execution

---

Total Estimate: 6 hours (1.5 days)
