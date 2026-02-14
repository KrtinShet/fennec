# E09-S02: Tasks

## T1: Create dispatch route

- [ ] Create `apps/api/src/routes/thread-dispatch.ts`
- [ ] Register POST `/api/threads/:id/dispatch` route
- [ ] Parse request body: `{ message: string }`
- [ ] Authenticate request (require valid session)
- [ ] Validate thread exists and user has access
- [ ] Return structured response: `{ status: "dispatched" | "queued", messageId: string }`

## T2: Check thread lock status

- [ ] Check `thread.lockType` and `thread.lockedBy` before dispatch
- [ ] If thread locked by local CLI (`lockType = "local"`): return 409 Conflict with message
- [ ] If thread locked by another cloud user: return 409 Conflict
- [ ] If thread not locked or locked by requesting user: proceed with dispatch
- [ ] Include lock info in error response for client display

## T3: Handle working status -- queue the message

- [ ] If `thread.status === "working"`: save message with `status = "queued"`
- [ ] Create `threadMessage` record with role "user", source "web", status "queued"
- [ ] Do NOT dispatch to daemon
- [ ] Broadcast `message_queued` event via WebSocket
- [ ] Return `{ status: "queued", messageId }` to client

## T4: Handle awaiting_input status -- dispatch to daemon

- [ ] If `thread.status === "awaiting_input"`: dispatch immediately
- [ ] Set thread status to `working`
- [ ] Create `threadMessage` record with role "user", source "web"
- [ ] Send dispatch request to daemon with thread ID and message
- [ ] Include `--resume <sessionId>` if session exists
- [ ] Broadcast `status_change` event via WebSocket

## T5: Broadcast events via WebSocket

- [ ] Broadcast `message_queued` event with message data when queued
- [ ] Broadcast `status_change` event when thread transitions to `working`
- [ ] Broadcast on thread-specific WebSocket channel
- [ ] Include thread ID and new status in broadcast payload
