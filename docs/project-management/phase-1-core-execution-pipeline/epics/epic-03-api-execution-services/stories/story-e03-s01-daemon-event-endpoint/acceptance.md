# E03-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon can POST events successfully

- [ ] POST to `/api/daemon-event` with valid token and body returns 200
- [ ] Response includes `{ received: N }` matching event count
- [ ] Events are persisted in the database

### AC2: Authentication rejects unauthorized requests

- [ ] Missing `X-Daemon-Token` header returns 401
- [ ] Invalid token returns 401
- [ ] Regular user session tokens are not accepted (this is daemon-only)

### AC3: Messages appear in database correctly

- [ ] `agent_output` events are stored as thread messages
- [ ] Message content, role, and type are mapped correctly
- [ ] `tool_use` and `tool_result` metadata is preserved
- [ ] Duplicate events are handled idempotently

### AC4: Thread status transitions correctly

- [ ] `turn_complete` event sets thread to `awaiting_input`
- [ ] `error` event sets thread to `error` with details
- [ ] Invalid transitions are rejected (logged, not applied)

### AC5: Session ID is captured for continuity

- [ ] `sessionId` from result events is stored on the thread record
- [ ] Subsequent messages can use the stored sessionId for `--resume`
