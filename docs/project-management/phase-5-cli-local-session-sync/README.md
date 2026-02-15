# Phase 5: CLI & Local Session Sync

## Overview

Phase 5 delivers the CLI tool and local session sync capability -- the feature that lets developers pull cloud agent sessions to their local machine, work with native Claude Code, and push changes back. This bridges the gap between Fennec's cloud-based agent execution and the local development workflow developers already know.

The CLI provides authentication, thread/task management, and the session pull/push lifecycle that makes Fennec portable.

## Goals

- Build a CLI tool (`fennec`) with auth, thread, task, and status commands
- Implement session pull: download a cloud session (branch + transcript + lock) to local machine
- Implement session push: sync local changes (git + transcript) back to cloud and release lock
- Create a typed ORPC API contract between CLI and backend
- Deliver locking mechanism to prevent cloud/local conflicts on the same thread

## Dependencies

- Phase 1 (E03 - API services must exist)
- Phase 4 (E08 - Session continuity with `--resume` support)

## Epics

| ID  | Epic                                                                         | Priority | Dependencies | Sprint |
| --- | ---------------------------------------------------------------------------- | -------- | ------------ | ------ |
| E11 | [CLI Core Infrastructure](./epics/epic-11-cli-core-infrastructure/README.md) | MEDIUM   | E03          | SPR-05 |
| E12 | [Session Sync (Pull/Push)](./epics/epic-12-session-sync/README.md)           | HIGH     | E08, E11     | SPR-06 |

## Timeline

- **SPR-05** (Week 9-10): CLI core infrastructure (auth, commands, API contract)
- **SPR-06** (Week 11-12): Session sync (lock API, pull, push, status, transcript sync)

## Success Criteria

- [x] `fennec auth login` authenticates via browser OAuth and stores token
- [x] `fennec auth login --token <key>` authenticates via API key for CI/headless
- [x] `fennec thread create/list/show` and `fennec task list` work against real API
- [x] `fennec session pull <thread-id>` downloads branch, transcript, acquires lock
- [x] User can immediately run `claude --resume <sessionId>` after pull
- [x] `fennec session push` syncs git changes + transcript + releases lock
- [x] `fennec session status` shows full local/remote sync state
- [x] `fennec session end` pushes and transitions thread to awaiting_input
- [x] Locking prevents cloud agent from running while session is locally checked out
- [x] Stale locks auto-expire after 24 hours
