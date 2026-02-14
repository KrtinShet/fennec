# E08-S02: Tasks

## T1: Parse session_id from agent stream-json init event

- [ ] Identify the `system` init event in Claude Code's `--output-format stream-json` output
- [ ] Extract `session_id` field from the init event payload
- [ ] Store session_id in daemon's in-memory state for the current agent run
- [ ] Handle missing session_id gracefully (older Claude Code versions)
- [ ] Add logging for session_id capture

## T2: Include session_id in daemon-event POST to API

- [ ] Add `sessionId` field to daemon event POST body
- [ ] Send session_id with every event (not just the init event)
- [ ] Ensure session_id is included in the initial "agent_started" event
- [ ] Validate session_id format before sending

## T3: Update daemon-event route to store sessionId on thread record

- [ ] Modify `apps/api/src/routes/daemon-event.ts` to read `sessionId` from event body
- [ ] Update thread record: `SET sessionId = :sessionId WHERE id = :threadId`
- [ ] Only update sessionId on first event of a turn (avoid unnecessary writes)
- [ ] Return sessionId in event response for daemon confirmation

## T4: Update daemon command builder to use --resume

- [ ] When `thread.sessionId` exists, add `--resume <sessionId>` flag to Claude Code command
- [ ] When `thread.sessionId` is null, use standard command (new session)
- [ ] Pass session ID to daemon via thread metadata in dispatch payload
- [ ] Log whether `--resume` or fresh session is being used

## T5: Validate session log file before --resume

- [ ] Check if session log file exists in sandbox before using `--resume`
- [ ] Session logs are typically at `~/.claude/projects/<project>/sessions/<sessionId>.jsonl`
- [ ] If log file missing: fall back to `--continue` flag (uses conversation history without session file)
- [ ] If `--continue` also unavailable: start fresh session and log warning
- [ ] Add unit test for fallback logic
