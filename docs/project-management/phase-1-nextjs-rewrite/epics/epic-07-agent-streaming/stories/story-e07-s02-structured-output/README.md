# E07-S02 — Structured Agent Output

## Story Info

| Field | Value |
|-------|-------|
| Epic | E07 - Agent Streaming in Chat |
| Sprint | Sprint 5 |
| Planned Window | Week 9 Day 3-5 |
| Status | Done |
| Estimate | 10 hours (1.5 days) |

## Goal

Render execution agent output with structured views -- not raw text, but tool-specific cards with collapsible groups (reference: terragon-labs).

## Deliverables

- Execution-specific message rendering
- Progress timeline
- Error blocks

## Dependencies

- E07-S01 (Agent Spawn + Output Streaming)
- E03-S03 (tool call rendering)

## Files

- [Tasks](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot

- Implemented in `apps/web-next/src/components/chat/progress-timeline.tsx`, `apps/web-next/src/components/chat/error-block.tsx`, `message-area.tsx`, `tool-group.tsx`, `chat-message-bubble.tsx`
- Build: 14/14 packages, 321 tests passing (234 daemon + 87 MCP)
