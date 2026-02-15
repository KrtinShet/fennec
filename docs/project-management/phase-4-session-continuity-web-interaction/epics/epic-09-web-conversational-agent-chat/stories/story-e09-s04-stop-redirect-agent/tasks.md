# E09-S04: Tasks

## T1: Add stop button to chat panel

- [x] Add stop button visible only when `thread.status === "working"`
- [x] Style as a prominent red/orange button (e.g., "Stop Agent")
- [x] Disable button while stop request is in flight
- [x] Hide button when thread is not in working state
- [x] Position near the message input area

## T2: Implement stop endpoint

- [x] Create `apps/api/src/routes/thread-stop.ts`
- [x] Register POST `/api/threads/:id/stop`
- [x] Authenticate request and validate thread access
- [x] Send "stop" signal to daemon for the thread's agent process
- [x] Return `{ status: "stopping" }` immediately (async operation)

## T3: Handle custom-stop event

- [x] Daemon sends `custom-stop` event when agent process is terminated
- [x] API receives the stop event and sets thread status to `awaiting_input`
- [x] Broadcast `status_change` event via WebSocket
- [x] Preserve session ID so user can resume with `--resume`
- [x] Log the stop event with reason

## T4: After stop, user can send new message to redirect

- [x] After stop completes, thread is in `awaiting_input` state
- [x] User can type a new message in the input box
- [x] New message dispatches via the standard dispatch flow (E09-S02)
- [x] Agent resumes with `--resume` and receives the new message
- [x] Previous partial work is preserved in the session
