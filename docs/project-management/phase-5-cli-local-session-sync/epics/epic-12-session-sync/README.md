# E12: Session Sync (Pull/Push)

## Overview

Implement the session pull/push lifecycle that lets developers check out a cloud agent session to their local machine, work with native Claude Code using `--resume`, and sync changes back. This is a key differentiating feature that bridges cloud agent execution with local development workflows.

The sync mechanism uses a locking protocol to prevent cloud/local conflicts, git for code changes, and a transcript sync API for conversation history.

## Priority

HIGH -- Key differentiating feature for Fennec.

## Dependencies

- E08 (Session Continuity) -- sessions must have `sessionId` tracking and `--resume` support
- E11 (CLI Core) -- CLI auth and API client must exist

## Stories

| ID      | Story                                                                                          | Estimate        | Status      |
| ------- | ---------------------------------------------------------------------------------------------- | --------------- | ----------- |
| E12-S01 | [Session Lock API](./stories/story-e12-s01-session-lock-api/README.md)                         | Week 11 Day 1-2 | Not Started |
| E12-S02 | [Session Pull Command](./stories/story-e12-s02-session-pull-command/README.md)                 | Week 11 Day 2-4 | Not Started |
| E12-S03 | [Session Push Command](./stories/story-e12-s03-session-push-command/README.md)                 | Week 11 Day 4-5 | Not Started |
| E12-S04 | [Session Status & End Commands](./stories/story-e12-s04-session-status-end-commands/README.md) | Week 12 Day 1-2 | Not Started |
| E12-S05 | [Transcript Sync API](./stories/story-e12-s05-transcript-sync-api/README.md)                   | Week 12 Day 2-3 | Not Started |

## Technical Notes

- Design doc: `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`
- Local sessions stored at `~/.fennec/sessions/<thread-id>/`
- Transcript files written to `~/.claude/projects/<hash>/<sessionId>.jsonl`
- Lock mechanism uses `lockedBy`, `lockType`, `lockedAt` fields on thread table
- Stale lock timeout: 24 hours
