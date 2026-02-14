# E03-S03: Thread Queue Processor

## Description

Build the queue processor that polls for threads in `queued` status and orchestrates their execution. This includes per-workspace concurrency limits, sandbox creation rate limiting, the full dequeue-to-execution flow, and failure handling with dead letter queue.

## Sprint

SPR-02 (Week 3 Day 3-5)

## Dependencies

- E03-S01 (daemon event endpoint for receiving results)
- E03-S02 (sandbox manager for provisioning)

## Deliverables

- `apps/api/src/services/queue.ts` -- thread queue processor
- Concurrency and rate limiting logic
- Dead letter queue for permanently failed threads

## Files Modified/Created

- `apps/api/src/services/queue.ts`
- `apps/api/src/index.ts` (start queue processor)
