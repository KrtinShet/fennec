# E09-S02: Message Dispatch Endpoint

## Description

Create the API endpoint for dispatching messages to threads. This endpoint handles the logic of checking thread lock status, queuing messages when the agent is working, and dispatching to the daemon when the thread is ready for input.

## Sprint

SPR-04 (Week 8 Day 1-2)

## Dependencies

- E08-S03 (Thread Status Machine) -- status-based dispatch logic
- E08-S02 (Daemon Session ID) -- session ID for --resume

## Deliverables

- POST /api/threads/:id/dispatch endpoint
- Lock checking logic
- Message queuing for working threads
- WebSocket broadcast for status changes

## Files Modified/Created

- `apps/api/src/routes/thread-dispatch.ts`
