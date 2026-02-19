# E46-S03 - Eliminate Streaming State Duplication

**Status**: Not Started
**Priority**: HIGH
**Sprint**: SPR-23 D5 – SPR-24 D1
**Epic**: [E46 - Frontend State Simplification](../../README.md)

## Goal

Refactor `use-thread-stream.ts` so streaming messages write directly to the React Query cache via `queryClient.setQueryData`, eliminating the parallel `useState` that duplicates cache state.

## Problem Statement

`apps/web/src/hooks/use-thread-stream.ts` currently maintains two separate pieces of streaming state alongside React Query:

1. `streamingMessages: StreamingMessage[]` — local `useState` array populated by WebSocket `agent_output` events
2. `threadStatus: ThreadStatus` — local `useState` string updated by WebSocket events

This duplicates state that already belongs in the React Query cache:

- Messages should be in `queryClient.getQueryData(["messages", threadId])`
- Thread status should be in `queryClient.getQueryData(["thread", threadId])`

When `turn_complete` fires, the hook calls `setStreamingMessages([])` and `queryClient.invalidateQueries` — meaning the same data is held in two places and then reconciled. This creates windows where UI shows stale streaming state.

## Solution

Replace all `useState` in `use-thread-stream.ts` with direct `queryClient.setQueryData` calls. Streaming messages append directly to the cache. Thread status updates patch the thread detail cache entry. The hook becomes a WebSocket subscription manager with no local state.

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- `apps/web/src/hooks/use-thread-stream.ts` — file to refactor
- `apps/web/src/api/thread.ts` — thread React Query hooks (query key format)
- `apps/web/src/api/message.ts` — message React Query hooks (query key format)
- `apps/web/src/contexts/websocket-context.tsx` — WebSocket connection factory

## Risks & Mitigations

| Risk                                                                 | Mitigation                                                                   |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Cache write ordering: out-of-order WebSocket messages corrupt stream | Include `timestamp` in each streaming message; sort on insert                |
| Streaming messages persist in cache after completion                 | Mark streaming messages with `ephemeral: true`; clear on `turn_complete`     |
| Components reading `streamingMessages` from hook need updating       | Audit all consumers of `useThreadStream()` — update to read from React Query |
