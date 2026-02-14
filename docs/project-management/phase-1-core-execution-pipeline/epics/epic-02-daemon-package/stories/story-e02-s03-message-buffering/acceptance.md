# E02-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Messages batch correctly

- [ ] Messages arriving within 1 second are combined into a single POST
- [ ] Messages for different threads are sent as separate batches
- [ ] Message ordering is preserved within each thread's batch

### AC2: Retry works for transient failures

- [ ] HTTP 500 triggers retry with increasing delay
- [ ] Network timeout triggers retry
- [ ] HTTP 400 does not trigger retry (fails immediately)
- [ ] Max 10 retry attempts before permanent failure

### AC3: No message loss on transient failures

- [ ] Failed messages are returned to the buffer for redelivery
- [ ] Messages sent before a failure are not duplicated
- [ ] Daemon shutdown flushes all remaining buffered messages

### AC4: Buffer overflow is handled gracefully

- [ ] Buffer cap of 10,000 messages prevents memory exhaustion
- [ ] Oldest messages are dropped when cap is reached
- [ ] Dropped message count is logged for observability

### AC5: Unit tests pass

- [ ] All delivery unit tests pass with `pnpm test`
- [ ] Tests cover debounce, grouping, retry, recovery, and overflow scenarios
