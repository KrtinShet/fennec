# E35-S01 Acceptance Criteria

## Functional Requirements

### 1. Single WebSocket Connection per User

- **Criterion**: At any point in time, only 1 active WebSocket connection exists per authenticated user
- **Verification**:
  - Run browser dev tools Network tab → WS filter
  - Interact with multiple real-time features simultaneously
  - Confirm only 1 WebSocket URL appears (no duplicates)

### 2. All Real-Time Features Work Through Shared Connection

- **Criterion**: Notifications, task streaming, and events all flow through the single shared connection
- **Verification**:
  - Open dashboard with notifications enabled
  - Start a live task stream
  - Trigger real-time events
  - Verify all three types of updates arrive correctly
  - Check browser console for connection/subscription logs

### 3. Automatic Reconnection Works

- **Criterion**: If WebSocket connection is lost, it automatically reconnects within 5 seconds
- **Verification**:
  - Open dashboard in browser
  - Kill network connection (DevTools Network Throttling → Offline)
  - Verify browser attempts automatic reconnection
  - Resume network
  - Verify automatic reconnection succeeds
  - Verify all subscriptions are active after reconnection

### 4. Subscription Cleanup Works

- **Criterion**: When a component unmounts, its subscriptions are cleaned up, but connection persists if other subscribers exist
- **Verification**:
  - Mount notification-context alone (should create 1 connection)
  - Mount use-live-task-stream hook (connection count should remain 1)
  - Unmount notification-context (connection should still exist)
  - Unmount use-live-task-stream (connection should close now)

## Code Quality Requirements

### 5. No Dead Code

- **Criterion**: All `createUserConnection()` calls removed from individual hooks/contexts
- **Verification**:
  - Grep for `createUserConnection` in `apps/web/src/` → results should be only in WebSocketProvider
  - Review code comments to ensure no TODOs related to connection creation

### 6. TypeScript Types Correct

- **Criterion**: All WebSocket-related types properly reflect shared connection model
- **Verification**:
  - Run `pnpm typecheck` → no errors
  - All hook signatures properly typed with WebSocket subscription return types

### 7. Tests All Passing

- **Criterion**: All new and existing tests pass
- **Verification**:
  - Run `pnpm test` → all pass
  - Specifically run `pnpm --filter web test` for frontend tests
  - Coverage for WebSocket provider > 80%

## Performance Requirements

### 8. No Performance Regression

- **Criterion**: Connection establishment time should be equal or better than before
- **Verification**:
  - Measure time from page load to first message received
  - Compare with baseline (should be same or faster)
  - No console warnings about memory leaks

### 9. Memory Usage Improved

- **Criterion**: Memory usage should decrease due to single connection instead of 3
- **Verification**:
  - Run browser memory profiler before and after
  - Measure heap size with all real-time features active
  - Expect ~30% reduction in WebSocket-related memory

## Integration Requirements

### 10. Backward Compatibility

- **Criterion**: Existing code consuming real-time data continues to work
- **Verification**:
  - All existing tests pass without modification
  - Manual testing of notification, task streaming, events features
  - No breaking changes to hook/context APIs (if internal changes, maintain adapter)

### 11. Logging & Observability

- **Criterion**: Connection events are logged for debugging
- **Verification**:
  - Check browser console for debug logs:
    - "WebSocket connection established"
    - "Subscriber added to channel X"
    - "Automatic reconnection triggered"
    - "Reconnection succeeded/failed"

## Testing Checklist

- [ ] Unit tests for WebSocketProvider pass
- [ ] Unit tests for each hook (notification-context, use-live-task-stream, use-realtime-events) pass
- [ ] Integration test with all three mounted simultaneously passes
- [ ] Manual test: Dashboard loads and receives real-time updates
- [ ] Manual test: Network offline → automatic reconnection → updates resume
- [ ] Manual test: Component unmount → proper subscription cleanup
- [ ] Browser console clean (no "Uncaught" errors related to WebSocket)
- [ ] TypeScript strict mode: no errors

## Sign-Off

- [ ] Code review passed
- [ ] All tests passing
- [ ] Performance metrics collected and acceptable
- [ ] Manual QA completed on both desktop and mobile browsers
