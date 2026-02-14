# E05-S01: Tasks

## T1: Update `apps/web/src/lib/websocket.ts` -- channel connections

- [ ] Implement `createThreadConnection(threadId, token)` that connects to `/ws/thread/:id`
- [ ] Implement `createUserConnection(token)` that connects to `/ws/user`
- [ ] Build WebSocket URL from `NEXT_PUBLIC_WS_URL` env var (or derive from API URL)
- [ ] Append auth token as query parameter: `?token=<sessionToken>`
- [ ] Return connection object with `subscribe`, `unsubscribe`, `close` methods
- [ ] Support multiple active connections (one per channel)
- [ ] Clean up connections on page unmount

## T2: Add message type handlers

- [ ] Implement `onAgentOutput(callback)` handler for `agent_output` events
- [ ] Implement `onTurnComplete(callback)` handler for `turn_complete` events
- [ ] Implement `onStatusChange(callback)` handler for `status_change` events
- [ ] Implement generic `onMessage(callback)` for all event types
- [ ] Parse incoming WebSocket messages as typed `RealtimeMessage` objects
- [ ] Handle unknown message types gracefully (log warning, don't crash)
- [ ] Support multiple handlers per event type

## T3: Implement exponential backoff reconnection

- [ ] On WebSocket close: attempt reconnection after delay
- [ ] Backoff schedule: 1s, 2s, 4s, 8s, 16s, 30s (max)
- [ ] Reset backoff on successful connection
- [ ] Add jitter to prevent thundering herd on server restart
- [ ] Stop reconnecting after 10 failed attempts (show error UI)
- [ ] Resubscribe to channels after successful reconnection
- [ ] Expose connection status: `connected`, `connecting`, `disconnected`, `error`

## T4: Update WebSocket context with query invalidation

- [ ] Update `apps/web/src/contexts/websocket-context.tsx`
- [ ] On `agent_output` events: invalidate thread messages query for the thread
- [ ] On `status_change` events: invalidate thread detail query
- [ ] On `turn_complete` events: invalidate thread messages and mark input ready
- [ ] On user-level events: invalidate relevant queries (threads list, tasks, sprints)
- [ ] Use `queryClient.invalidateQueries()` with appropriate query keys
- [ ] Debounce invalidations to prevent excessive refetching (100ms)
