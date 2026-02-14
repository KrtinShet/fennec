# E08-S03: Thread Status Machine (awaiting_input)

## Description

Implement the thread status machine that supports multi-turn conversations. When an agent completes a turn, the thread transitions to `awaiting_input` (not `complete`), allowing the user to send follow-up messages. Messages sent while the agent is working are queued and auto-dispatched when the turn completes.

## Sprint

SPR-04 (Week 7 Day 3-4)

## Dependencies

- E08-S01 (DB Schema) -- `awaiting_input` status value
- E08-S02 (Daemon Session ID) -- session ID for `--resume`

## Deliverables

- Thread status transitions: working -> awaiting_input -> working
- Message queuing for in-flight agent turns
- Queued message auto-dispatch on turn completion
- Explicit "complete" transition (user-initiated)

## Files Modified/Created

- `apps/api/src/services/thread-status.ts` (new)
- `apps/api/src/routes/daemon-event.ts` (update turn completion handler)
- `apps/api/src/routes/thread.ts` (update message handling)
