# E09-S02: Tasks

## T1: Create dispatch route

- [x] Create `apps/api/src/routes/thread-dispatch.ts`
- [x] Register POST `/api/threads/:id/dispatch` route
- [x] Parse request body: `{ message: string }`
- [x] Authenticate request (require valid session)
- [x] Validate thread exists and user has access
- [x] Return structured response: `{ status: "dispatched" | "queued", messageId: string }`

## T2: Check thread lock status

- [x] Check `thread.lockType` and `thread.lockedBy` before dispatch
- [x] If thread locked by local CLI (`lockType = "local"`): return 409 Conflict with message
- [x] If thread locked by another cloud user: return 409 Conflict
- [x] If thread not locked or locked by requesting user: proceed with dispatch
- [x] Include lock info in error response for client display

## T3: Handle working status -- queue the message

- [x] If `thread.status === "working"`: save message with `status = "queued"`
- [x] Create `threadMessage` record with role "user", source "web", status "queued"
- [x] Do NOT dispatch to daemon
- [x] Broadcast `message_queued` event via WebSocket
- [x] Return `{ status: "queued", messageId }` to client

## T4: Handle awaiting_input status -- dispatch to daemon

- [x] If `thread.status === "awaiting_input"`: dispatch immediately
- [x] Set thread status to `working`
- [x] Create `threadMessage` record with role "user", source "web"
- [x] Send dispatch request to daemon with thread ID and message
- [x] Include `--resume <sessionId>` if session exists
- [x] Broadcast `status_change` event via WebSocket

## T5: Broadcast events via WebSocket

- [x] Broadcast `message_queued` event with message data when queued
- [x] Broadcast `status_change` event when thread transitions to `working`
- [x] Broadcast on thread-specific WebSocket channel
- [x] Include thread ID and new status in broadcast payload
