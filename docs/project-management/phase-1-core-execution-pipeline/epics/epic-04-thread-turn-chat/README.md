# Epic 04: Thread Turn Chat Architecture

## Overview

Introduces the `thread_turn` concept — a lightweight processing record that enables conversational chat with codebase-aware AI agents. Users can talk to their codebase (via Claude Code in plan/read-only mode) before committing to task execution.

## Dependencies

- E01 (Sandbox Package) — sandbox provisioning
- E02 (Daemon Package) — agent spawning, `permissionMode` already supported
- E03 (API Execution Services) — daemon-event handler, sandbox manager (shared)

## Stories

| ID      | Story                 | Tasks | Priority | Status |
| ------- | --------------------- | ----- | -------- | ------ |
| E04-S01 | Schema & Service      | 7     | HIGH     | Done   |
| E04-S02 | Turn Processor (New)  | 8     | HIGH     | Done   |
| E04-S03 | Wiring & Verification | 4     | HIGH     | Done   |

## Files Changed

### New files

- `packages/db/src/schema/thread-turn.ts` — Drizzle schema + enums
- `apps/api/src/services/turn-processor.ts` — TurnProcessor class

### Modified files

- `packages/db/src/schema/index.ts` — export new schema
- `apps/api/src/services/types.ts` — TurnProcessorConfig type
- `apps/api/src/services/thread.ts` — createMessage auto-creates turn for user messages
- `apps/api/src/services/daemon-event.ts` — marks turns completed on terminal events
- `apps/api/src/routes/thread.ts` — GET /threads/:threadId/turns endpoint
- `apps/api/src/index.ts` — starts TurnProcessor alongside existing queue processor

## Key Decisions

- **Loose coupling**: `TurnProcessor` (chat) and `ThreadQueueProcessor` (tasks) are independent processors sharing the same sandbox/daemon. Existing queue.ts is untouched.
- **Thread Turn vs extending Thread Message**: Chose separate table for clean separation of content (messages) from processing state (turns). Queue needs dedicated rows to claim with `FOR UPDATE SKIP LOCKED`.
- **Permission Mode**: `plan` = read-only chat (Claude Code `--permission-mode plan`), `full` = execution (Claude Code `--dangerously-skip-permissions`).
- **Sandbox stays alive**: Thread sandbox persists for thread lifetime. `--resume sessionId` provides conversation continuity.
- **Task creation**: AI proposes tasks during chat, user explicitly approves to trigger execution.
