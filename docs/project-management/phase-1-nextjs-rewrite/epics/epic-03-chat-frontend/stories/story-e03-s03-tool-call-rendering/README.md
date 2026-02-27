# E03-S03 — Tool Call Rendering

## Meta

| Field | Value |
|-------|-------|
| Epic | E03 - Chat Frontend |
| Sprint | Sprint 2 |
| Planned Window | Week 4 Day 3-4 |
| Status | Done |

## Goal

Render agent tool calls as collapsible cards with tool-specific views. Reference: terragon-labs `components/chat/tools/` for rendering patterns.

## Deliverables

- ToolCallCard component with collapsible behavior
- Tool-specific renderers: Edit (diff view), Bash (ANSI output), Read (file preview), Write (file content)
- Collapsible grouping for sequential tool calls ("Working..." section)

## Dependencies

- E03-S02 (Message Rendering)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/components/chat/tool-call-card.tsx`, `apps/web-next/src/components/chat/tools/`
- Build: `pnpm build` (0 errors, 14/14 packages)
- Tests: 234 daemon tests passing
- Commit: 6cabdde
- Acceptance: all criteria verified
