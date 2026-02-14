# E09-S04: Tasks

## T1: Add stop button to chat panel

- [ ] Add stop button visible only when `thread.status === "working"`
- [ ] Style as a prominent red/orange button (e.g., "Stop Agent")
- [ ] Disable button while stop request is in flight
- [ ] Hide button when thread is not in working state
- [ ] Position near the message input area

## T2: Implement stop endpoint

- [ ] Create `apps/api/src/routes/thread-stop.ts`
- [ ] Register POST `/api/threads/:id/stop`
- [ ] Authenticate request and validate thread access
- [ ] Send "stop" signal to daemon for the thread's agent process
- [ ] Return `{ status: "stopping" }` immediately (async operation)

## T3: Handle custom-stop event

- [ ] Daemon sends `custom-stop` event when agent process is terminated
- [ ] API receives the stop event and sets thread status to `awaiting_input`
- [ ] Broadcast `status_change` event via WebSocket
- [ ] Preserve session ID so user can resume with `--resume`
- [ ] Log the stop event with reason

## T4: After stop, user can send new message to redirect

- [ ] After stop completes, thread is in `awaiting_input` state
- [ ] User can type a new message in the input box
- [ ] New message dispatches via the standard dispatch flow (E09-S02)
- [ ] Agent resumes with `--resume` and receives the new message
- [ ] Previous partial work is preserved in the session
