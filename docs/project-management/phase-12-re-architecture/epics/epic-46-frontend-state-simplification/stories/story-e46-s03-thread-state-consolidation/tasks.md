# E46-S03 Task Breakdown

## T1. Audit current thread message state

- [ ] Map all components that consume `useGetMessages` and track which also maintain local message state via useState
- [ ] Map how `use-thread-stream.ts` maintains its own message buffer and how it diverges from query cache
- [ ] Document the reconciliation gap: what happens when streaming state and query state disagree

## T2. Refactor use-thread-stream to write to query cache

- [ ] Modify `use-thread-stream.ts` to use `queryClient.setQueryData` for incoming stream messages instead of local state
- [ ] Ensure streaming updates are appended to the existing `["messages", threadId]` query data
- [ ] Handle partial/incomplete messages during active streaming (use a separate ephemeral key or a `streaming` flag)
- [ ] Remove any local useState/useReducer that previously held message arrays

## T3. Create unified useThreadMessages hook

- [ ] Create or refactor a single `useThreadMessages(threadId)` hook in `apps/web/src/api/thread.ts`
- [ ] Hook returns query data that includes both fetched and stream-appended messages
- [ ] Expose `isStreaming` boolean derived from WebSocket connection state
- [ ] Deprecate or remove separate streaming message hooks

## T4. Migrate thread components

- [ ] Update thread chat component to consume `useThreadMessages` exclusively
- [ ] Remove any local message state (useState for messages array) in thread view components
- [ ] Verify scroll-to-bottom behavior still works with cache-driven updates
- [ ] Test with active streaming: messages appear in real-time without flicker

---

Total Estimate: 8 hours (2 days)
