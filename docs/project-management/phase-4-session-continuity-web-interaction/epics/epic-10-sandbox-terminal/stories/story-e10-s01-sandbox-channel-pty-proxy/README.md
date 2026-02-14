# E10-S01: Sandbox Channel & PTY Proxy

## Description

Create the WebSocket channel and PTY proxy that connects browser terminals to sandbox shell sessions. This involves creating a sandbox-specific WebSocket channel, spawning PTY processes via the sandbox provider SDK, and proxying bidirectional I/O between the browser and the sandbox.

## Sprint

SPR-05 (Week 9 Day 1-3)

## Dependencies

- E04 (Realtime WebSocket) -- WebSocket infrastructure
- E01 (Sandbox Package) -- sandbox provider SDK for PTY creation

## Deliverables

- `packages/realtime/src/channels/sandbox-channel.ts`
- Bidirectional PTY I/O proxy
- Sandbox keepalive on terminal activity
- Idle cleanup timer

## Files Modified/Created

- `packages/realtime/src/channels/sandbox-channel.ts`
- `packages/realtime/src/index.ts` (re-export)
