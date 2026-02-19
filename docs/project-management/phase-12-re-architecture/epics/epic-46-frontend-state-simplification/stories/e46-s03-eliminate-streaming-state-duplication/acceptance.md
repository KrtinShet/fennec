# E46-S03 Acceptance Criteria

## Functional Requirements

### 1. No useState in use-thread-stream.ts

- **Criterion**: `use-thread-stream.ts` contains zero `useState` calls
- **Verification**:
  - Grep `useState` in `apps/web/src/hooks/use-thread-stream.ts` → zero results
  - Only `useEffect`, `useRef`, `useQueryClient`, and `useWebSocket` remain

### 2. Streaming Messages Appear in React Query Cache

- **Criterion**: During an active agent turn, `queryClient.getQueryData(["messages", threadId])` includes ephemeral streaming messages
- **Verification**:
  - Open React Query DevTools during agent streaming
  - Messages cache entry shows new messages with `isEphemeral: true`
  - Messages cache updates in real time as `agent_output` events arrive

### 3. Thread Status in React Query Cache

- **Criterion**: During an active agent turn, `queryClient.getQueryData(["thread", threadId])` reflects current status
- **Verification**:
  - React Query DevTools shows `thread` cache entry with updated `status` field
  - Status transitions from `working` → `awaiting_input` on `turn_complete`

### 4. Ephemeral Messages Cleared on Turn Complete

- **Criterion**: When `turn_complete` fires, all `isEphemeral: true` messages are removed from cache, then `invalidateQueries` triggers a fresh fetch
- **Verification**:
  - Unit test passes for turn_complete handler
  - After agent turn, messages cache contains only persisted messages from API

### 5. Streaming UI Still Works

- **Criterion**: Thread view continues to show streaming text in real time during agent turns
- **Verification**:
  - Start an agent task
  - Thread view updates incrementally as agent writes output
  - No blank periods or UI freezes
  - Final response persists after turn completes

## Code Quality Requirements

### 6. UseThreadStreamResult Type Updated

- **Criterion**: `streamingMessages: StreamingMessage[]` and `threadStatus: ThreadStatus` removed from return type
- **Verification**:
  - TypeScript interface `UseThreadStreamResult` no longer includes those fields
  - `pnpm typecheck` → zero errors

### 7. Tests Pass

- **Criterion**: All new tests for cache-direct streaming pass
- **Verification**:
  - `pnpm --filter web test -- use-thread-stream` → all pass
  - No existing tests broken

## Testing Checklist

- [ ] `useState` removed from `use-thread-stream.ts`
- [ ] `agent_output` writes ephemeral message to React Query cache
- [ ] `status_change` updates thread cache entry
- [ ] `turn_complete` removes ephemeral messages and invalidates
- [ ] All consumers of `useThreadStream` updated to read from React Query
- [ ] Streaming UI verified manually — real-time updates still work
- [ ] `pnpm typecheck` clean
- [ ] `pnpm test` green
