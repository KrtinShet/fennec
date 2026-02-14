# E09-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Messages dispatch to daemon correctly

- [ ] Messages sent to `awaiting_input` threads dispatch to daemon immediately
- [ ] Thread status transitions to `working` on dispatch
- [ ] Daemon receives the message and session ID for --resume
- [ ] Client receives `{ status: "dispatched" }` response

### AC2: Messages queue correctly when agent is working

- [ ] Messages sent to `working` threads are saved with queued status
- [ ] Client receives `{ status: "queued" }` response
- [ ] Queued messages are visible in the thread message list
- [ ] WebSocket `message_queued` event is broadcast

### AC3: Lock status is enforced

- [ ] Locked threads (by CLI) return 409 with descriptive message
- [ ] Unlocked threads proceed normally
- [ ] Lock information is included in error response

### AC4: WebSocket events fire correctly

- [ ] `message_queued` broadcast when message is queued
- [ ] `status_change` broadcast when thread transitions to working
- [ ] Events are scoped to the correct thread channel
