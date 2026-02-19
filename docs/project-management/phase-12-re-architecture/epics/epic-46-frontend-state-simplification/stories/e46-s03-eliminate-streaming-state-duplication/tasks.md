# E46-S03 Tasks

## T1: Audit all consumers of useThreadStream

- [ ] Grep for `useThreadStream` across `apps/web/src/` — list every component that imports it
- [ ] Document which fields each consumer reads: `streamingMessages`, `threadStatus`, `connectionStatus`, `isStreaming`, `hasError`
- [ ] Identify which consumers will need to switch to React Query reads after refactor
- [ ] Check `apps/web/src/components/thread/` for any direct references to `StreamingMessage` type

## T2: Define streaming message cache shape

- [ ] Decide on cache key for messages: `["messages", threadId]` (must match existing `useGetMessages` hook in `apps/web/src/api/`)
- [ ] Extend message type to include `isEphemeral: boolean` flag for streaming messages
- [ ] Define `StreamingCacheMessage` interface (extends existing message type with `isEphemeral: true`)
- [ ] Document ordering: messages must be sorted by `timestamp` ascending when written to cache
- [ ] Decide on thread status cache key: patch `["thread", threadId]` query data with `{ status: ThreadStatus }`

## T3: Refactor use-thread-stream.ts to write to cache

- [ ] Remove `const [streamingMessages, setStreamingMessages] = useState<StreamingMessage[]>([])` from `apps/web/src/hooks/use-thread-stream.ts`
- [ ] Remove `const [threadStatus, setThreadStatus] = useState<ThreadStatus>('idle')`
- [ ] Replace `setStreamingMessages(prev => [...prev, msg])` in `agent_output` handler with:
  ```ts
  queryClient.setQueryData(
    ["messages", threadId],
    (old: Message[] | undefined) => [
      ...(old ?? []),
      { ...msg, isEphemeral: true },
    ],
  );
  ```
- [ ] Replace `setThreadStatus(...)` in `status_change` handler with:
  ```ts
  queryClient.setQueryData(["thread", threadId], (old) =>
    old ? { ...old, status: newStatus } : old,
  );
  ```
- [ ] In `turn_complete` handler, replace `setStreamingMessages([])` with:
  ```ts
  queryClient.setQueryData(
    ["messages", threadId],
    (old: Message[] | undefined) => (old ?? []).filter((m) => !m.isEphemeral),
  );
  queryClient.invalidateQueries({ queryKey: ["messages", threadId] });
  ```
- [ ] Update `UseThreadStreamResult` return type — remove `streamingMessages` and `threadStatus` fields
- [ ] Return only `connectionStatus`, `isStreaming` (derived from cache), `hasError`

## T4: Update all consumer components

- [ ] Update each consumer identified in T1 to read messages from `useGetMessages(threadId)` instead of `streamingMessages`
- [ ] Update consumers reading `threadStatus` to read from `useGetThread(threadId).thread?.status`
- [ ] Update `isStreaming` derivation: `messages.some(m => m.isEphemeral)` instead of `streamingMessages.length > 0`
- [ ] Remove any local `StreamingMessage` type imports from consumer components
- [ ] Verify streaming UI still visually updates during an active agent turn

## T5: Add tests for cache-direct streaming

- [ ] Create `apps/web/src/__tests__/hooks/use-thread-stream.test.ts`
- [ ] Test: `agent_output` WebSocket event → `queryClient.getQueryData(["messages", threadId])` contains new message
- [ ] Test: `status_change` event → `queryClient.getQueryData(["thread", threadId]).status` updated
- [ ] Test: `turn_complete` event → ephemeral messages removed from cache, `invalidateQueries` called
- [ ] Test: message ordering — out-of-order WebSocket events produce sorted cache
- [ ] Test: hook cleanup — `conn.close()` called on unmount
- [ ] Run `pnpm --filter web test` — all tests pass
