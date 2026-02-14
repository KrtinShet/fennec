# E11-S02: CLI Core Commands

## Description

Implement the core CLI commands for interacting with Fennec threads and tasks. Commands include thread creation, listing, detail view, task listing, and workspace status overview. Uses Ink components for rich, well-formatted terminal output.

## Sprint

SPR-05 (Week 9 Day 2-4)

## Dependencies

E11-S01 (CLI auth and API client must exist).

## Deliverables

- `apps/cli/src/commands/thread.ts` with create, list, show subcommands
- `apps/cli/src/commands/task.ts` with list subcommand
- `apps/cli/src/commands/status.ts` with workspace overview
- `apps/cli/src/components/` with Ink rendering components

## Files Modified/Created

- `apps/cli/src/commands/thread.ts`
- `apps/cli/src/commands/task.ts`
- `apps/cli/src/commands/status.ts`
- `apps/cli/src/components/table.tsx`
- `apps/cli/src/components/status-indicator.tsx`
- `apps/cli/src/components/streaming.tsx`
- `apps/cli/src/index.ts` (register new commands)
