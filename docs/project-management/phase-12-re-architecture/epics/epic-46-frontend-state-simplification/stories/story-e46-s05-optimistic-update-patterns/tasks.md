# E46-S05 Task Breakdown

## T1. Create optimistic mutation utility

- [x] Create shared helper in `apps/web/src/lib/optimistic.ts` for consistent optimistic update pattern
- [x] Helper should provide: `onMutate` (snapshot + optimistic write), `onError` (rollback), `onSettled` (invalidate)
- [x] Support both list mutations (update item in array) and detail mutations (update single entity)

## T2. Implement optimistic task status updates

- [x] Add optimistic update to `useUpdateTask` in `apps/web/src/api/task.ts`
- [x] On mutate: immediately update task status in `["tasks", projectId]` cache
- [x] On error: roll back to snapshot
- [x] On settled: invalidate to re-sync with server

## T3. Implement optimistic message sends

- [x] Add optimistic update to `useSendMessage` and `useDispatchMessage` in `apps/web/src/api/thread.ts`
- [x] On mutate: append optimistic message with `pending` flag to `["messages", threadId]` cache
- [x] On success: replace optimistic message with server response (matching by content or temp ID)
- [x] On error: remove optimistic message and show error toast

## T4. Implement optimistic thread actions

- [x] Add optimistic update to `useArchiveThread` — immediately move thread to archived in list
- [x] Add optimistic update to `useCompleteThread` — immediately update thread status
- [x] Add optimistic update to `useDeleteThread` — immediately remove from list

## T5. Add tests for optimistic patterns

- [x] Unit test: optimistic task status update rolls back on API failure
- [x] Unit test: optimistic message send shows pending state then resolves
- [x] Unit test: concurrent optimistic updates don't corrupt cache

---

Total Estimate: 8 hours (2 days)
