# E08: Session Continuity Model

## Overview

Build the foundational data model and daemon integration for session continuity. This enables multi-turn conversations with agents by capturing session IDs, implementing session locking, and building a thread status machine that cycles between `working` and `awaiting_input` states.

## Priority

HIGH -- Foundational for both web chat (E09) and CLI sync (Phase 5).

## Dependencies

- E02 (Daemon Package) -- daemon captures and propagates session IDs
- E03 (API Execution Services) -- API stores session data on thread records

## Stories

| ID      | Story                                                                                              | Estimate       | Status      |
| ------- | -------------------------------------------------------------------------------------------------- | -------------- | ----------- |
| E08-S01 | [DB Schema for Session Continuity](./stories/story-e08-s01-db-schema-session-continuity/README.md) | Week 7 Day 1-2 | Not Started |
| E08-S02 | [Daemon Session ID Capture](./stories/story-e08-s02-daemon-session-id-capture/README.md)           | Week 7 Day 2-3 | Not Started |
| E08-S03 | [Thread Status Machine (awaiting_input)](./stories/story-e08-s03-thread-status-machine/README.md)  | Week 7 Day 3-4 | Not Started |

## Technical Notes

- Session IDs come from Claude Code's `stream-json` init event
- `--resume <sessionId>` continues an existing session; `--continue` uses conversation history
- Thread locking prevents concurrent edits from web and CLI
- `awaiting_input` is a new intermediate state between `working` and `complete`
- Design doc: `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`
