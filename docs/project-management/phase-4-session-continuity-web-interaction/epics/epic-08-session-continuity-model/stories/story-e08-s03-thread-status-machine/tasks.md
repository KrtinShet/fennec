# E08-S03: Tasks

## T1: Implement agent turn completion -> awaiting_input

- [x] Create `apps/api/src/services/thread-status.ts`
- [x] On agent turn completion event: set `thread.status = "awaiting_input"` (not "complete")
- [x] Broadcast status change via WebSocket to connected clients
- [x] Update thread `updatedAt` timestamp
- [x] Log status transition for debugging

## T2: Implement follow-up message dispatch

- [x] When user sends message to a thread with status `awaiting_input`:
  - Set thread status to `working`
  - Dispatch message to daemon with `--resume <sessionId>`
  - Broadcast status change via WebSocket
- [x] When user sends message to a thread with status `queued` or new:
  - Set thread status to `working`
  - Dispatch message to daemon (fresh or resume based on sessionId)
- [x] Return appropriate response to client (dispatched vs queued)

## T3: Implement message queuing

- [x] When user sends message while thread status is `working`:
  - Save message to `threadMessage` table with `status = "queued"`
  - Do NOT dispatch to daemon
  - Return response indicating message was queued
- [x] Show queued messages in thread UI with visual indicator
- [x] Allow multiple messages to be queued

## T4: Implement queued message dispatch

- [x] On agent turn completion (before setting `awaiting_input`):
  - Check for queued messages on the thread
  - If queued messages exist: dispatch the oldest queued message
  - Update queued message status to "sent"
  - Keep thread status as `working` (skip `awaiting_input`)
- [x] If no queued messages: set status to `awaiting_input`
- [x] Process one queued message at a time (FIFO)

## T5: Implement explicit thread completion

- [x] Thread only reaches status `complete` when user explicitly marks it done
- [x] Create endpoint or action: POST /api/threads/:id/complete
- [x] On complete: set status to `complete`, stop any running agent
- [x] Prevent dispatching new messages to completed threads
- [x] Allow reopening completed threads (set back to `awaiting_input`)
