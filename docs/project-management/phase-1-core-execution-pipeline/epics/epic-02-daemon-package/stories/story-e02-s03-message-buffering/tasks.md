# E02-S03: Tasks

## T1: Implement 1-second debounced message flush to /api/daemon-event

- [x] Create `packages/daemon/src/delivery.ts`
- [x] Implement `MessageDelivery` class that accumulates `DaemonEvent` objects
- [x] Flush buffer every 1 second (debounced -- reset timer on each new message)
- [x] On flush: POST buffered events to `${FENNEC_API_URL}/api/daemon-event`
- [x] Include `X-Daemon-Token` header for authentication
- [x] Include `Content-Type: application/json` header
- [x] Implement forced flush on daemon shutdown (don't lose final messages)

## T2: Implement message grouping by threadId for batched delivery

- [x] Group buffered messages by `threadId` before sending
- [x] Send one batch per thread per flush cycle
- [x] Maintain message ordering within each thread's batch
- [x] Include batch metadata: `threadId`, `messageCount`, `timestamp`
- [x] Log batch sizes for monitoring

## T3: Implement retry with exponential backoff

- [x] Use `RetryBackoff` from E02-S01 with config: base 1s, max 60s, 10 attempts, 1.3x multiplier, 0.3 jitter
- [x] Retry on HTTP 5xx and network errors
- [x] Do not retry on HTTP 4xx (client errors are permanent)
- [x] Log each retry attempt with attempt number and delay
- [x] Report permanent failure after max attempts exhausted

## T4: Implement buffer recovery on POST failure

- [x] On delivery failure: put unsent messages back into the buffer
- [x] Prepend failed messages to buffer (maintain ordering)
- [x] Cap buffer size to prevent memory exhaustion (max 10,000 messages)
- [x] Drop oldest messages when buffer is full (log warning)
- [x] Track dropped message count for observability

## T5: Unit tests for buffering and retry logic

- [x] Create `packages/daemon/src/__tests__/delivery.test.ts`
- [x] Test debounce: rapid messages within 1s are batched together
- [x] Test grouping: messages for different threads are separated
- [x] Test retry: transient failures trigger retry with backoff
- [x] Test recovery: failed messages are returned to buffer
- [x] Test buffer cap: overflow drops oldest messages
- [x] Test forced flush: shutdown delivers remaining messages
- [x] Mock HTTP calls for test isolation
