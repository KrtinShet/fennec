# E02-S03: Message Buffering & Delivery

## Description

Implement the message delivery pipeline from daemon to API. Messages are buffered for 1 second (debounced), grouped by thread ID, and delivered via HTTP POST to `/api/daemon-event`. Failed deliveries trigger exponential backoff retry with buffer recovery to prevent message loss.

## Sprint

SPR-02 (Week 2 Day 4-5)

## Dependencies

- E02-S01 (daemon core, retry class)
- E02-S02 (messages come from agent adapter)

## Deliverables

- Message buffering with 1-second debounce flush
- HTTP POST delivery to `/api/daemon-event`
- Retry with exponential backoff
- Unit tests for buffering and retry logic

## Files Modified/Created

- `packages/daemon/src/delivery.ts`
- `packages/daemon/src/daemon.ts` (wired to delivery)
- `packages/daemon/src/__tests__/delivery.test.ts`
