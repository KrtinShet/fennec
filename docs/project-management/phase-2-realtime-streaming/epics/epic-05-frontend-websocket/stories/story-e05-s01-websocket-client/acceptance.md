# E05-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Frontend connects to WebSocket server

- [ ] `createThreadConnection(threadId)` establishes WebSocket connection
- [ ] Connection is authenticated with session token
- [ ] Connection status is exposed as `connected`

### AC2: Message handlers receive typed events

- [ ] `onAgentOutput` callback fires when agent produces output
- [ ] `onTurnComplete` callback fires when agent finishes a turn
- [ ] `onStatusChange` callback fires when thread status changes
- [ ] Events are properly typed as `RealtimeMessage<T>`

### AC3: Auto-reconnect handles disconnections

- [ ] Connection drops trigger automatic reconnection with backoff
- [ ] Successful reconnection resubscribes to channels
- [ ] 10 consecutive failures show error state in UI
- [ ] Backoff resets on successful connection

### AC4: React Query cache stays current

- [ ] Agent output events invalidate thread message queries
- [ ] Status changes invalidate thread detail queries
- [ ] User-level events invalidate relevant list queries
- [ ] Invalidations are debounced to prevent excessive refetching
