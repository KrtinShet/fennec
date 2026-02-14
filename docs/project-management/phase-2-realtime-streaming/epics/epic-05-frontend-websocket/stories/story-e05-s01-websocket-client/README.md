# E05-S01: WebSocket Client Upgrade

## Description

Upgrade the existing frontend WebSocket client to support channel-based connections to the realtime server. Add typed message handlers for agent output, turn completion, and status changes. Implement exponential backoff reconnection and integrate with React Query for automatic cache invalidation.

## Sprint

SPR-03 (Week 5 Day 3-5)

## Dependencies

- E04-S02 (WebSocket server must accept connections)

## Deliverables

- Updated `apps/web/src/lib/websocket.ts` with channel connection support
- Updated `apps/web/src/contexts/websocket-context.tsx` with query invalidation

## Files Modified/Created

- `apps/web/src/lib/websocket.ts`
- `apps/web/src/contexts/websocket-context.tsx`
