# E04-S01: Channel Manager & Types

## Description

Define the channel type system and build the channel manager that handles room lifecycle -- creating channels, tracking connections, broadcasting events, and cleaning up idle channels. Includes heartbeat monitoring to detect and disconnect stale connections.

## Sprint

SPR-03 (Week 5 Day 1-2)

## Dependencies

- E03 (daemon event types exist)

## Deliverables

- `packages/realtime/src/types.ts` -- channel and event types
- `packages/realtime/src/channel-manager.ts` -- room lifecycle management

## Files Modified/Created

- `packages/realtime/package.json`
- `packages/realtime/tsconfig.json`
- `packages/realtime/src/types.ts`
- `packages/realtime/src/channel-manager.ts`
- `packages/realtime/src/index.ts`
