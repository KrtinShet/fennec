# E08-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Thread cycles through working -> awaiting_input -> working correctly

- [ ] Agent turn completion sets thread to `awaiting_input`
- [ ] User sending follow-up message sets thread back to `working`
- [ ] Status transitions are broadcast via WebSocket
- [ ] Thread does not automatically reach `complete`

### AC2: Queued messages auto-dispatch

- [ ] Messages sent during `working` status are saved as queued
- [ ] On turn completion, queued messages dispatch automatically (FIFO)
- [ ] Thread stays in `working` when queued messages exist
- [ ] Only transitions to `awaiting_input` when queue is empty

### AC3: Explicit completion works

- [ ] User can mark a thread as complete via dedicated action
- [ ] Completed threads reject new message dispatches
- [ ] Completed threads can be reopened

### AC4: Edge cases are handled

- [ ] Multiple rapid messages during `working` all queue correctly
- [ ] Status transitions are atomic (no race conditions)
- [ ] WebSocket clients receive all status change notifications
