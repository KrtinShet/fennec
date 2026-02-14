# E04-S02: Hono WebSocket Adapter

## Description

Create the WebSocket upgrade handler for the Hono HTTP framework used by the API server. This adapter handles WebSocket connection upgrades, validates authentication tokens, routes connections to the correct channels based on URL parameters, and exposes the `createRealtimeHandler()` public API.

## Sprint

SPR-03 (Week 5 Day 2-3)

## Dependencies

- E04-S01 (channel manager must exist)

## Deliverables

- `packages/realtime/src/adapters/hono.ts` -- Hono WebSocket adapter
- `packages/realtime/src/index.ts` -- public API
- WebSocket route wired into API server

## Files Modified/Created

- `packages/realtime/src/adapters/hono.ts`
- `packages/realtime/src/index.ts` (updated exports)
- `apps/api/src/index.ts` (WebSocket route)
