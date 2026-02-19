# Frontend Polling Audit — E39-S04 T1

## `refetchInterval` Usages in `apps/web/src/api/`

| Hook                 | File          | Interval    | Purpose                                               |
| -------------------- | ------------- | ----------- | ----------------------------------------------------- |
| `useGetFlowRunSteps` | `flow.ts:119` | `3000` (3s) | Poll flow run step progress while a flow is executing |

**Only 1 hook uses `refetchInterval`.** All other query hooks rely on TanStack Query defaults (no polling) and mutation `onSuccess` invalidation.

## `staleTime` Overrides

No custom `staleTime` overrides found in `apps/web/src/api/`. All hooks inherit the default `staleTime: 60_000` from `apps/web/src/lib/query-client.ts`.

## Existing WebSocket-Driven Invalidation (in `websocket-context.tsx`)

The `WebSocketProvider` already subscribes to user-level events and invalidates:

- `thread_update` -> `["threads"]`
- `task_update` -> `["tasks"]`
- `sprint_update` -> `["sprints"]`

These are broad invalidations (no specific ID scoping).

## Audit Date

2026-02-19
