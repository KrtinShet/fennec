# E38-S03 - Refactor Thread Service to Conversation Service

## Overview

- Epic: [E38 - Thread & Execution Context Separation](../../README.md)
- Sprint: Sprint 20
- Planned window: Week 40 Day 3-4
- Status: Not Started

## Goal

Rename and refactor `apps/api/src/services/thread.ts` into `conversation.ts`, stripping all execution-infrastructure concerns (sandbox, daemon, lock) and updating every downstream consumer (routes, turn-processor, daemon-event service, WebSocket). Maintain backward-compatible route paths during the migration window.

## Deliverables

- `apps/api/src/services/conversation.ts` — pure conversation CRUD with no sandbox/lock columns
- Updated `apps/api/src/routes/thread.ts` → `apps/api/src/routes/conversation.ts` with same URL paths for backward compat
- Updated `apps/api/src/services/turn-processor.ts` — reads conversation row for chat context, reads execution_context row for sandbox/daemon fields
- Updated `apps/api/src/services/daemon-event.ts` — looks up `executionContextId` not `threadId` for sandbox state
- Updated `apps/api/src/lib/websocket.ts` or realtime package — broadcast on `conversationId` channel

## Dependencies

- E38-S02 must be complete (execution context service exists)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
