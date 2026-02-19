# E46-S03 Task Breakdown

## T1. Audit current thread message state

- [x] Map all components that consume `useGetMessages` and track which also maintain local message state via useState
- [x] Map how `use-thread-stream.ts` maintains its own message buffer and how it diverges from query cache
- [x] Document the reconciliation gap: what happens when streaming state and query state disagree

## T2. Refactor use-thread-stream to write to query cache

- [x] Modify `use-thread-stream.ts` to use `queryClient.setQueryData` for incoming stream messages instead of local state
- [x] Ensure streaming updates are appended to the existing `["messages", threadId]` query data
- [x] Handle partial/incomplete messages during active streaming (use a separate ephemeral key or a `streaming` flag)
- [x] Remove any local useState/useReducer that previously held message arrays

## T3. Create unified useThreadMessages hook

- [x] Create or refactor a single `useThreadMessages(threadId)` hook in `apps/web/src/api/thread.ts`
- [x] Hook returns query data that includes both fetched and stream-appended messages
- [x] Expose `isStreaming` boolean derived from WebSocket connection state
- [x] Deprecate or remove separate streaming message hooks

## T4. Migrate thread components

- [x] Update thread chat component to consume `useThreadMessages` exclusively
- [x] Remove any local message state (useState for messages array) in thread view components
- [x] Verify scroll-to-bottom behavior still works with cache-driven updates
- [x] Test with active streaming: messages appear in real-time without flicker

---

Total Estimate: 8 hours (2 days)
