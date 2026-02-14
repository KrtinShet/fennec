# E09-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can stop a running agent

- [ ] Stop button is visible when agent is working
- [ ] Clicking stop sends signal to daemon
- [ ] Agent process terminates within a few seconds
- [ ] Thread transitions to `awaiting_input` after stop

### AC2: Users can redirect with a new message

- [ ] After stopping, message input is enabled
- [ ] Sending a new message dispatches to daemon with --resume
- [ ] Agent receives the new instruction and continues from session state
- [ ] Previous partial output is preserved in the message history

### AC3: Stop is safe and recoverable

- [ ] Session ID is preserved after stop (not cleared)
- [ ] No data loss from stopping mid-execution
- [ ] Stop button disables during the stop request (no double-stop)
- [ ] Error during stop is reported to user (not silently swallowed)
