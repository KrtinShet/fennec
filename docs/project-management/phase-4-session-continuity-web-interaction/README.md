# Phase 4: Session Continuity & Web Agent Interaction

## Overview

Phase 4 delivers the session continuity model and web-based conversational agent chat. This enables users to have multi-turn conversations with agents through the web UI, with sessions that persist across turns, support follow-up messages, and allow stopping/redirecting agents mid-execution. It also includes a sandbox terminal for power users.

**Depends on Phase 1** (execution pipeline) and **Phase 2** (realtime streaming).

## Design Reference

See `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md` for the detailed design document.

## Goals

- Model session continuity in the database (session IDs, locking, sync records)
- Capture and propagate session IDs from the daemon for `--resume` support
- Implement a thread status machine (working -> awaiting_input -> working cycle)
- Build a web chat panel with streaming agent output and follow-up message support
- Support stopping and redirecting agents mid-execution
- Provide a sandbox terminal (xterm.js) for direct shell access alongside chat

## Epics

| ID  | Epic                                                                                           | Priority | Dependencies | Sprint         |
| --- | ---------------------------------------------------------------------------------------------- | -------- | ------------ | -------------- |
| E08 | [Session Continuity Model](./epics/epic-08-session-continuity-model/README.md)                 | HIGH     | E02, E03     | SPR-04         |
| E09 | [Web-Based Conversational Agent Chat](./epics/epic-09-web-conversational-agent-chat/README.md) | HIGH     | E08, E04     | SPR-04, SPR-05 |
| E10 | [Sandbox Terminal (Web)](./epics/epic-10-sandbox-terminal/README.md)                           | MEDIUM   | E04, E01     | SPR-05         |

## Timeline

- **SPR-04** (Week 7-8): Session continuity DB schema, daemon session capture, thread status machine, chat panel, message dispatch
- **SPR-05** (Week 9-10): Agent output rendering, stop/redirect, sandbox terminal

## Success Criteria

- [x] Session IDs are captured from agent init events and stored on thread records
- [x] Follow-up messages use `--resume` to continue existing sessions
- [x] Thread status cycles correctly: working -> awaiting_input -> working
- [x] Queued messages auto-dispatch when agent turn completes
- [x] Web chat panel renders streaming agent output with tool call detail
- [x] Users can stop a running agent and redirect with a new message
- [x] Sandbox terminal connects via WebSocket PTY proxy with full shell access
- [x] Terminal stays alive while active via keepalive mechanism
