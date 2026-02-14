# E02-S03: Tasks

## T1: Implement 1-second debounced message flush to /api/daemon-event

- [ ] Create `packages/daemon/src/delivery.ts`
- [ ] Implement `MessageDelivery` class that accumulates `DaemonEvent` objects
- [ ] Flush buffer every 1 second (debounced -- reset timer on each new message)
- [ ] On flush: POST buffered events to `${FENNEC_API_URL}/api/daemon-event`
- [ ] Include `X-Daemon-Token` header for authentication
- [ ] Include `Content-Type: application/json` header
- [ ] Implement forced flush on daemon shutdown (don't lose final messages)

## T2: Implement message grouping by threadId for batched delivery

- [ ] Group buffered messages by `threadId` before sending
- [ ] Send one batch per thread per flush cycle
- [ ] Maintain message ordering within each thread's batch
- [ ] Include batch metadata: `threadId`, `messageCount`, `timestamp`
- [ ] Log batch sizes for monitoring

## T3: Implement retry with exponential backoff

- [ ] Use `RetryBackoff` from E02-S01 with config: base 1s, max 60s, 10 attempts, 1.3x multiplier, 0.3 jitter
- [ ] Retry on HTTP 5xx and network errors
- [ ] Do not retry on HTTP 4xx (client errors are permanent)
- [ ] Log each retry attempt with attempt number and delay
- [ ] Report permanent failure after max attempts exhausted

## T4: Implement buffer recovery on POST failure

- [ ] On delivery failure: put unsent messages back into the buffer
- [ ] Prepend failed messages to buffer (maintain ordering)
- [ ] Cap buffer size to prevent memory exhaustion (max 10,000 messages)
- [ ] Drop oldest messages when buffer is full (log warning)
- [ ] Track dropped message count for observability

## T5: Unit tests for buffering and retry logic

- [ ] Create `packages/daemon/src/__tests__/delivery.test.ts`
- [ ] Test debounce: rapid messages within 1s are batched together
- [ ] Test grouping: messages for different threads are separated
- [ ] Test retry: transient failures trigger retry with backoff
- [ ] Test recovery: failed messages are returned to buffer
- [ ] Test buffer cap: overflow drops oldest messages
- [ ] Test forced flush: shutdown delivers remaining messages
- [ ] Mock HTTP calls for test isolation
