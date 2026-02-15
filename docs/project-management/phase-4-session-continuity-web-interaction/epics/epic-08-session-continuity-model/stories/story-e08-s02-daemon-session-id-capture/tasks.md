# E08-S02: Tasks

## T1: Parse session_id from agent stream-json init event

- [x] Identify the `system` init event in Claude Code's `--output-format stream-json` output
- [x] Extract `session_id` field from the init event payload
- [x] Store session_id in daemon's in-memory state for the current agent run
- [x] Handle missing session_id gracefully (older Claude Code versions)
- [x] Add logging for session_id capture

## T2: Include session_id in daemon-event POST to API

- [x] Add `sessionId` field to daemon event POST body
- [x] Send session_id with every event (not just the init event)
- [x] Ensure session_id is included in the initial "agent_started" event
- [x] Validate session_id format before sending

## T3: Update daemon-event route to store sessionId on thread record

- [x] Modify `apps/api/src/routes/daemon-event.ts` to read `sessionId` from event body
- [x] Update thread record: `SET sessionId = :sessionId WHERE id = :threadId`
- [x] Only update sessionId on first event of a turn (avoid unnecessary writes)
- [x] Return sessionId in event response for daemon confirmation

## T4: Update daemon command builder to use --resume

- [x] When `thread.sessionId` exists, add `--resume <sessionId>` flag to Claude Code command
- [x] When `thread.sessionId` is null, use standard command (new session)
- [x] Pass session ID to daemon via thread metadata in dispatch payload
- [x] Log whether `--resume` or fresh session is being used

## T5: Validate session log file before --resume

- [x] Check if session log file exists in sandbox before using `--resume`
- [x] Session logs are typically at `~/.claude/projects/<project>/sessions/<sessionId>.jsonl`
- [x] If log file missing: fall back to `--continue` flag (uses conversation history without session file)
- [x] If `--continue` also unavailable: start fresh session and log warning
- [ ] Add unit test for fallback logic
