# E12-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Status shows full sync state accurately

- [ ] `fennec session status` displays uncommitted changes, commits ahead, new messages
- [ ] Status shows remote thread status and lock state
- [ ] Status warns about stale locks approaching expiry
- [ ] Status works from any directory within the session repo

### AC2: End properly cleans up and releases

- [ ] `fennec session end` pushes git changes and transcript
- [ ] After end, thread status transitions to "awaiting_input"
- [ ] After end, session lock is released
- [ ] `--complete` flag transitions thread to "complete" instead

### AC3: Edge cases are handled gracefully

- [ ] Pulling a thread that is already pulled locally prompts the user
- [ ] Push with merge conflicts provides actionable git guidance
- [ ] Stale lock warnings appear when lock is within 4 hours of expiry
- [ ] Missing session produces a helpful "how to pull" message
