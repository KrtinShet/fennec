# E46-S07 Task Breakdown

## T1. Define event-to-cache invalidation map

- [x] Document all WebSocket event types emitted by the API (agent_output, status_change, turn_complete, task_update, etc.)
- [x] Map each event type to the specific query keys it should invalidate or update
- [x] Classify each as `setQueryData` (direct cache write) vs. `invalidateQueries` (trigger refetch)
- [x] Document in `apps/web/src/lib/cache-invalidation-map.ts`

## T2. Implement cache-direct writes for streaming events

- [x] `agent_output` → `queryClient.setQueryData(queryKeys.messages.list(threadId), ...)` — append message
- [x] `status_change` → `queryClient.setQueryData(queryKeys.threads.detail(threadId), ...)` — update status field
- [x] `task_update` → `queryClient.setQueryData(queryKeys.tasks.list(projectId), ...)` — update task in list

## T3. Implement invalidation for completion events

- [x] `turn_complete` → `queryClient.invalidateQueries(queryKeys.messages.list(threadId))` — refetch for final state
- [x] `task_complete` → `queryClient.invalidateQueries(queryKeys.tasks.list(projectId))` — refetch task list
- [x] `sprint_update` → `queryClient.invalidateQueries(queryKeys.sprints.list(projectId))` — refetch sprint data

## T4. Refactor use-realtime-events

- [x] Remove all local useState from `use-realtime-events.ts`
- [x] Convert to a pure dispatch hook: receive WebSocket events, call corresponding cache operations
- [x] Ensure hook is mounted once at app level (via WebSocket context), not per-component

## T5. Remove polling-based refetch

- [x] Grep for `refetchInterval` across all hooks in `apps/web/src/api/`
- [x] Remove refetchInterval from all hooks that now have real-time cache updates
- [x] Keep refetchInterval only for data that has no WebSocket event (e.g., billing data)
- [x] Verify no stale data scenarios exist after removing polling

---

Total Estimate: 8 hours (2 days)
