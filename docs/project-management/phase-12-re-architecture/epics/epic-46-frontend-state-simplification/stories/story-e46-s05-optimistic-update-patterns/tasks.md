# E46-S05 Task Breakdown

## T1. Create optimistic mutation utility

- [ ] Create shared helper in `apps/web/src/lib/optimistic.ts` for consistent optimistic update pattern
- [ ] Helper should provide: `onMutate` (snapshot + optimistic write), `onError` (rollback), `onSettled` (invalidate)
- [ ] Support both list mutations (update item in array) and detail mutations (update single entity)

## T2. Implement optimistic task status updates

- [ ] Add optimistic update to `useUpdateTask` in `apps/web/src/api/task.ts`
- [ ] On mutate: immediately update task status in `["tasks", projectId]` cache
- [ ] On error: roll back to snapshot
- [ ] On settled: invalidate to re-sync with server

## T3. Implement optimistic message sends

- [ ] Add optimistic update to `useSendMessage` and `useDispatchMessage` in `apps/web/src/api/thread.ts`
- [ ] On mutate: append optimistic message with `pending` flag to `["messages", threadId]` cache
- [ ] On success: replace optimistic message with server response (matching by content or temp ID)
- [ ] On error: remove optimistic message and show error toast

## T4. Implement optimistic thread actions

- [ ] Add optimistic update to `useArchiveThread` — immediately move thread to archived in list
- [ ] Add optimistic update to `useCompleteThread` — immediately update thread status
- [ ] Add optimistic update to `useDeleteThread` — immediately remove from list

## T5. Add tests for optimistic patterns

- [ ] Unit test: optimistic task status update rolls back on API failure
- [ ] Unit test: optimistic message send shows pending state then resolves
- [ ] Unit test: concurrent optimistic updates don't corrupt cache

---

Total Estimate: 8 hours (2 days)
