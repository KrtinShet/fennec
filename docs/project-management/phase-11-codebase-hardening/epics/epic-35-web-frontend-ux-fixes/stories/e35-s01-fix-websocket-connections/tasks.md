# E35-S01 Tasks

## T1: Audit all WS connection points

- [ ] Review `contexts/notification-context.tsx:76` — document how it calls `createUserConnection()`
- [ ] Review `hooks/use-live-task-stream.ts:80` — document how it calls `createUserConnection()`
- [ ] Review `hooks/use-realtime-events.ts:37` — document how it calls `createUserConnection()`
- [ ] Document the differences in how each uses the connection (subscription channels, message handlers)
- [ ] Create audit summary document or comment in code showing current flow
- [ ] Identify common patterns vs. unique logic in each location

## T2: Create shared user-level WebSocket via context or singleton

- [ ] Decide on pattern: context provider vs. module-level singleton (recommend: context for React integration)
- [ ] Create or refactor `WebSocketProvider` in `apps/web/src/contexts/` to manage single connection
- [ ] Implement message subscription registry (map of channel → subscribers)
- [ ] Implement automatic reconnection logic with exponential backoff
- [ ] Add connection lifecycle hooks (onConnect, onDisconnect, onReconnect)
- [ ] Add error handling and logging for connection issues
- [ ] Ensure provider is placed high in app tree (likely in `apps/web/src/contexts/index.tsx` or layout wrapper)

## T3: Refactor notification-context, use-live-task-stream, use-realtime-events

- [ ] Update `notification-context.tsx` to use shared WebSocket connection instead of creating its own
- [ ] Update `use-live-task-stream.ts` to subscribe to shared connection
- [ ] Update `use-realtime-events.ts` to subscribe to shared connection
- [ ] Replace `createUserConnection()` calls with `useWebSocket()` or equivalent hook
- [ ] Ensure each hook properly handles subscription cleanup (unsubscribe on unmount)
- [ ] Update TypeScript types to reflect new connection model
- [ ] Remove now-unused connection creation code from individual hooks

## T4: Add tests verifying only one WS connection per user

- [ ] Create test in `apps/web/src/__tests__/websocket.test.ts`:
  - [ ] Test that only one connection is created when multiple hooks mount
  - [ ] Test that connection is reused across different hook instances
  - [ ] Test that connection persists even when one hook unmounts (others still subscribed)
  - [ ] Test that connection properly disconnects when all subscribers are unmounted
- [ ] Add integration test:
  - [ ] Mount notification-context, use-live-task-stream, use-realtime-events all at once
  - [ ] Verify only 1 WebSocket connection is established
- [ ] Test reconnection logic:
  - [ ] Simulate connection drop
  - [ ] Verify automatic reconnection
  - [ ] Verify all subscribers are re-subscribed after reconnection

## Acceptance Criteria

All tasks completed with:

- No connection creation code outside `WebSocketProvider`
- All 3 original connection points refactored to use shared connection
- All tests passing
- No console errors related to WebSocket connections
