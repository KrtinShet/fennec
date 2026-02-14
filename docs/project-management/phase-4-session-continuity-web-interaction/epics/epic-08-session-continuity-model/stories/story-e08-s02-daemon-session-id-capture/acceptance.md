# E08-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: First message creates session

- [ ] First message dispatched to a thread creates a new Claude Code session
- [ ] Session ID is captured from the init event and stored on the thread record
- [ ] Thread's `sessionId` field is non-null after first agent turn

### AC2: Follow-up messages use --resume

- [ ] Second message dispatched to a thread uses `--resume <sessionId>`
- [ ] Agent continues from the previous conversation context
- [ ] Session ID is preserved (same value) across turns

### AC3: Session ID stored and updated per turn

- [ ] Each turn updates the thread's `sessionId` field
- [ ] Session ID is present in daemon event payloads
- [ ] API route correctly extracts and stores session ID

### AC4: Fallback works when session file is missing

- [ ] Missing session log triggers `--continue` fallback
- [ ] Missing `--continue` support triggers fresh session
- [ ] Fallback is logged for debugging
- [ ] Agent still executes successfully after fallback
