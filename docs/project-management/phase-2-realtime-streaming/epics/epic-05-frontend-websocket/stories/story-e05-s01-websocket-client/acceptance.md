# E05-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Frontend connects to WebSocket server

- [x] `createThreadConnection(threadId)` establishes WebSocket connection
- [x] Connection is authenticated with session token
- [x] Connection status is exposed as `connected`

### AC2: Message handlers receive typed events

- [x] `onAgentOutput` callback fires when agent produces output
- [x] `onTurnComplete` callback fires when agent finishes a turn
- [x] `onStatusChange` callback fires when thread status changes
- [x] Events are properly typed as `RealtimeMessage<T>`

### AC3: Auto-reconnect handles disconnections

- [x] Connection drops trigger automatic reconnection with backoff
- [x] Successful reconnection resubscribes to channels
- [x] 10 consecutive failures show error state in UI
- [x] Backoff resets on successful connection

### AC4: React Query cache stays current

- [x] Agent output events invalidate thread message queries
- [x] Status changes invalidate thread detail queries
- [x] User-level events invalidate relevant list queries
- [x] Invalidations are debounced to prevent excessive refetching
