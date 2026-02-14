# E08-S02: Daemon Session ID Capture

## Description

Update the daemon to capture session IDs from Claude Code's stream-json output and propagate them through the system. This enables `--resume` support for multi-turn conversations, where follow-up messages continue the same Claude Code session rather than starting a new one.

## Sprint

SPR-04 (Week 7 Day 2-3)

## Dependencies

- E08-S01 (DB Schema) -- sessionId column on thread table
- E02 (Daemon Package) -- daemon process that spawns Claude Code

## Deliverables

- Daemon parses session_id from agent init event
- Session ID included in daemon-event POST payloads
- API stores session ID on thread record
- Daemon uses `--resume` when session ID exists

## Files Modified/Created

- `apps/daemon/src/` (stream parser, event sender)
- `apps/api/src/routes/daemon-event.ts` (store sessionId)
