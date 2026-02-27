# E07-S03 — Agent Lifecycle Controls

## Story Info

| Field | Value |
|-------|-------|
| Epic | E07 - Agent Streaming in Chat |
| Sprint | Sprint 5 |
| Planned Window | Week 10 Day 1-3 |
| Status | Done |
| Estimate | 8 hours (1 day) |

## Goal

Add kill/restart/status controls for agents running in chat context.

## Deliverables

- Inline kill button
- Restart capability
- Stuck detection with auto-prompt
- Status indicators

## Dependencies

- E07-S01 (Agent Spawn + Output Streaming)
- E07-S02 (Structured Agent Output)

## Files

- [Tasks](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot

- Implemented in `apps/web-next/src/components/chat/execution-banner.tsx`, `agent-status-indicator.tsx`, `chat-layout.tsx` (kill/restart/stuck detection)
- Build: 14/14 packages, 321 tests passing (234 daemon + 87 MCP)
