# E36-S04 - Acceptance Criteria

## Acceptance Requirement

Daemon uses tested MessageDelivery class. No unbounded Map growth in realtime. Timer leaks fixed in sandbox-channel.

## Verification Checklist

### MessageDelivery Integration

- [x] Daemon uses MessageDelivery class from delivery.ts
- [x] Inline delivery logic removed from daemon.ts
- [x] MessageDelivery instance properly instantiated with dependencies
- [x] Message batching still works correctly
- [x] Delivery retries on failure
- [x] Integration tested with existing daemon tests

### Broadcast Helper Memory Fix

- [x] lastBroadcast Map has TTL or periodic cleanup mechanism
- [x] Map entries expire after set time (60s TTL or 5min periodic)
- [x] Old broadcast entries are removed
- [x] Map size stays bounded over time
- [x] Recent broadcasts still function correctly
- [x] Memory usage stable under sustained broadcast load

### Idle Timer Management

- [x] warningTimer property added to PtySession
- [x] New timer clears old timer before creation
- [x] Only one timer active per session at a time
- [x] Timer fires at correct interval (this.warningThreshold)
- [x] Session destruction clears timer
- [x] No resource leaks on session creation/destruction cycles

### Test Coverage

- [x] MessageDelivery integration test passes
- [x] Broadcast helper cleanup test passes
- [x] Idle timer management tests pass
- [x] All tests run with `pnpm test`
- [x] No test regressions from changes

## Test Criteria

- [x] Daemon message delivery succeeds consistently
- [x] Broadcast Map doesn't grow unbounded after 1 hour of operation
- [x] No resource warnings from uncleaned timers
- [x] Multiple session creation/destruction cycles complete cleanly
- [x] Memory usage stable during extended operation

## Success Definition

All runtime issues resolved:

- **Delivery**: Uses tested, reliable code path
- **Memory**: No unbounded growth from cached broadcast data
- **Resources**: All timers properly cleaned up on session end
