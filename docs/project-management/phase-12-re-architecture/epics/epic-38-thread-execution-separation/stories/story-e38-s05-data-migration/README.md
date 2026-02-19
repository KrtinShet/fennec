# E38-S05 - Data Migration Script

## Overview

- Epic: [E38 - Thread & Execution Context Separation](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 41 Day 1-2
- Status: Not Started

## Goal

Write and test a migration script that populates the new `conversation`, `conversation_message`, and `execution_context` tables from existing `thread` and `thread_message` data, preserving all message history, task associations, sandbox links, and sprint groupings. The script must be idempotent and have a tested rollback path.

## Deliverables

- `packages/db/src/migrations/migrate-thread-to-conversation.ts` — TypeScript migration script runnable via `tsx`
- `packages/db/src/migrations/rollback-conversation-to-thread.ts` — rollback script
- Data validation report output (logged to stdout on completion)
- Production deployment runbook appended to `epic-38-thread-execution-separation/migration-strategy.md`

## Dependencies

- E38-S01 (schema exists)
- E38-S02 (execution context service exists)
- E38-S03 (conversation service exists)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
