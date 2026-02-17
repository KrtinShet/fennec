# E35-S01 Tasks

## T1: Audit all WS connection points

- [x] Review `contexts/notification-context.tsx:76` — document how it calls `createUserConnection()`
- [x] Review `hooks/use-live-task-stream.ts:80` — document how it calls `createUserConnection()`
- [x] Review `hooks/use-realtime-events.ts:37` — document how it calls `createUserConnection()`
- [x] Document the differences in how each uses the connection (subscription channels, message handlers)
- [x] Create audit summary document or comment in code showing current flow
- [x] Identify common patterns vs. unique logic in each location

## T2: Create shared user-level WebSocket via context or singleton

- [x] Decide on pattern: context provider vs. module-level singleton (recommend: context for React integration)
- [x] Create or refactor `WebSocketProvider` in `apps/web/src/contexts/` to manage single connection
- [x] Implement message subscription registry (map of channel → subscribers)
- [x] Implement automatic reconnection logic with exponential backoff
- [x] Add connection lifecycle hooks (onConnect, onDisconnect, onReconnect)
- [x] Add error handling and logging for connection issues
- [x] Ensure provider is placed high in app tree (likely in `apps/web/src/contexts/index.tsx` or layout wrapper)

## T3: Refactor notification-context, use-live-task-stream, use-realtime-events

- [x] Update `notification-context.tsx` to use shared WebSocket connection instead of creating its own
- [x] Update `use-live-task-stream.ts` to subscribe to shared connection
- [x] Update `use-realtime-events.ts` to subscribe to shared connection
- [x] Replace `createUserConnection()` calls with `useWebSocket()` or equivalent hook
- [x] Ensure each hook properly handles subscription cleanup (unsubscribe on unmount)
- [x] Update TypeScript types to reflect new connection model
- [x] Remove now-unused connection creation code from individual hooks

## T4: Add tests verifying only one WS connection per user

- [x] Create test in `apps/web/src/__tests__/websocket.test.ts`:
  - [x] Test that only one connection is created when multiple hooks mount
  - [x] Test that connection is reused across different hook instances
  - [x] Test that connection persists even when one hook unmounts (others still subscribed)
  - [x] Test that connection properly disconnects when all subscribers are unmounted
- [x] Add integration test:
  - [x] Mount notification-context, use-live-task-stream, use-realtime-events all at once
  - [x] Verify only 1 WebSocket connection is established
- [x] Test reconnection logic:
  - [x] Simulate connection drop
  - [x] Verify automatic reconnection
  - [x] Verify all subscribers are re-subscribed after reconnection

## Acceptance Criteria

All tasks completed with:

- [x] No connection creation code outside `WebSocketProvider`
- [x] All 3 original connection points refactored to use shared connection
- [x] All tests passing
- [x] No console errors related to WebSocket connections
