# E02-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Messages batch correctly

- [x] Messages arriving within 1 second are combined into a single POST
- [x] Messages for different threads are sent as separate batches
- [x] Message ordering is preserved within each thread's batch

### AC2: Retry works for transient failures

- [x] HTTP 500 triggers retry with increasing delay
- [x] Network timeout triggers retry
- [x] HTTP 400 does not trigger retry (fails immediately)
- [x] Max 10 retry attempts before permanent failure

### AC3: No message loss on transient failures

- [x] Failed messages are returned to the buffer for redelivery
- [x] Messages sent before a failure are not duplicated
- [x] Daemon shutdown flushes all remaining buffered messages

### AC4: Buffer overflow is handled gracefully

- [x] Buffer cap of 10,000 messages prevents memory exhaustion
- [x] Oldest messages are dropped when cap is reached
- [x] Dropped message count is logged for observability

### AC5: Unit tests pass

- [x] All delivery unit tests pass with `pnpm test`
- [x] Tests cover debounce, grouping, retry, recovery, and overflow scenarios
