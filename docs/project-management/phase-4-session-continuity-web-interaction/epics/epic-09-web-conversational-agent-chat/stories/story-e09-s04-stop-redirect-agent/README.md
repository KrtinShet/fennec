# E09-S04: Stop & Redirect Agent

## Description

Enable users to stop a running agent mid-execution and redirect it with a new message. This includes a stop button in the chat panel, a stop API endpoint, and handling the transition from stopped to awaiting_input so the user can send a new instruction.

## Sprint

SPR-05 (Week 8 Day 3-4)

## Dependencies

- E09-S01 (Chat Panel Component) -- UI for stop button
- E09-S02 (Message Dispatch) -- dispatch after stop

## Deliverables

- Stop button in chat panel
- POST /api/threads/:id/stop endpoint
- Stop event handling in daemon
- Thread transition to awaiting_input after stop

## Files Modified/Created

- `apps/web/src/components/thread/chat-panel.tsx` (add stop button)
- `apps/api/src/routes/thread-stop.ts`
- `apps/daemon/src/` (stop signal handling)
