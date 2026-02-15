# E05-S01: Tasks

## T1: Update `apps/web/src/lib/websocket.ts` -- channel connections

- [x] Implement `createThreadConnection(threadId, token)` that connects to `/ws/thread/:id`
- [x] Implement `createUserConnection(token)` that connects to `/ws/user`
- [x] Build WebSocket URL from `NEXT_PUBLIC_WS_URL` env var (or derive from API URL)
- [x] Append auth token as query parameter: `?token=<sessionToken>`
- [x] Return connection object with `subscribe`, `unsubscribe`, `close` methods
- [x] Support multiple active connections (one per channel)
- [x] Clean up connections on page unmount

## T2: Add message type handlers

- [x] Implement `onAgentOutput(callback)` handler for `agent_output` events
- [x] Implement `onTurnComplete(callback)` handler for `turn_complete` events
- [x] Implement `onStatusChange(callback)` handler for `status_change` events
- [x] Implement generic `onMessage(callback)` for all event types
- [x] Parse incoming WebSocket messages as typed `RealtimeMessage` objects
- [x] Handle unknown message types gracefully (log warning, don't crash)
- [x] Support multiple handlers per event type

## T3: Implement exponential backoff reconnection

- [x] On WebSocket close: attempt reconnection after delay
- [x] Backoff schedule: 1s, 2s, 4s, 8s, 16s, 30s (max)
- [x] Reset backoff on successful connection
- [x] Add jitter to prevent thundering herd on server restart
- [x] Stop reconnecting after 10 failed attempts (show error UI)
- [x] Resubscribe to channels after successful reconnection
- [x] Expose connection status: `connected`, `connecting`, `disconnected`, `error`

## T4: Update WebSocket context with query invalidation

- [x] Update `apps/web/src/contexts/websocket-context.tsx`
- [x] On `agent_output` events: invalidate thread messages query for the thread
- [x] On `status_change` events: invalidate thread detail query
- [x] On `turn_complete` events: invalidate thread messages and mark input ready
- [x] On user-level events: invalidate relevant queries (threads list, tasks, sprints)
- [x] Use `queryClient.invalidateQueries()` with appropriate query keys
- [x] Debounce invalidations to prevent excessive refetching (100ms)
