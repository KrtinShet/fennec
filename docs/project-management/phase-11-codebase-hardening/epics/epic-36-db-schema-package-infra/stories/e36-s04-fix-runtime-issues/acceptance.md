# E36-S04 - Acceptance Criteria

## Acceptance Requirement

Daemon uses tested MessageDelivery class. No unbounded Map growth in realtime. Timer leaks fixed in sandbox-channel.

## Verification Checklist

### MessageDelivery Integration

- [ ] Daemon uses MessageDelivery class from delivery.ts
- [ ] Inline delivery logic removed from daemon.ts
- [ ] MessageDelivery instance properly instantiated with dependencies
- [ ] Message batching still works correctly
- [ ] Delivery retries on failure
- [ ] Integration tested with existing daemon tests

### Broadcast Helper Memory Fix

- [ ] lastBroadcast Map has TTL or periodic cleanup mechanism
- [ ] Map entries expire after set time (60s TTL or 5min periodic)
- [ ] Old broadcast entries are removed
- [ ] Map size stays bounded over time
- [ ] Recent broadcasts still function correctly
- [ ] Memory usage stable under sustained broadcast load

### Idle Timer Management

- [ ] warningTimer property added to PtySession
- [ ] New timer clears old timer before creation
- [ ] Only one timer active per session at a time
- [ ] Timer fires at correct interval (this.warningThreshold)
- [ ] Session destruction clears timer
- [ ] No resource leaks on session creation/destruction cycles

### Test Coverage

- [ ] MessageDelivery integration test passes
- [ ] Broadcast helper cleanup test passes
- [ ] Idle timer management tests pass
- [ ] All tests run with `pnpm test`
- [ ] No test regressions from changes

## Test Criteria

- [ ] Daemon message delivery succeeds consistently
- [ ] Broadcast Map doesn't grow unbounded after 1 hour of operation
- [ ] No resource warnings from uncleaned timers
- [ ] Multiple session creation/destruction cycles complete cleanly
- [ ] Memory usage stable during extended operation

## Success Definition

All runtime issues resolved:

- **Delivery**: Uses tested, reliable code path
- **Memory**: No unbounded growth from cached broadcast data
- **Resources**: All timers properly cleaned up on session end
