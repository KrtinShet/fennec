# E03-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon can POST events successfully

- [x] POST to `/api/daemon-event` with valid token and body returns 200
- [x] Response includes `{ received: N }` matching event count
- [x] Events are persisted in the database

### AC2: Authentication rejects unauthorized requests

- [x] Missing `X-Daemon-Token` header returns 401
- [x] Invalid token returns 401
- [x] Regular user session tokens are not accepted (this is daemon-only)

### AC3: Messages appear in database correctly

- [x] `agent_output` events are stored as thread messages
- [x] Message content, role, and type are mapped correctly
- [x] `tool_use` and `tool_result` metadata is preserved
- [x] Duplicate events are handled idempotently

### AC4: Thread status transitions correctly

- [x] `turn_complete` event sets thread to `awaiting_input`
- [x] `error` event sets thread to `error` with details
- [x] Invalid transitions are rejected (logged, not applied)

### AC5: Session ID is captured for continuity

- [x] `sessionId` from result events is stored on the thread record
- [x] Subsequent messages can use the stored sessionId for `--resume`
