# E10-S02: Terminal Panel Component

## Description

Build the browser-side terminal component using xterm.js. This includes integration with the sandbox WebSocket channel, terminal resize handling, connection state UI, and a resizable split view alongside the chat panel.

## Sprint

SPR-05 (Week 9 Day 3-5)

## Dependencies

- E10-S01 (Sandbox Channel & PTY Proxy) -- WebSocket channel for terminal I/O

## Deliverables

- Terminal panel component with xterm.js
- WebSocket integration for PTY I/O
- Connection state UI
- Resizable split view layout

## Files Modified/Created

- `apps/web/src/components/thread/terminal-panel.tsx`
- `apps/web/src/components/thread/thread-layout.tsx` (split view)
- `apps/web/package.json` (add xterm.js dependencies)
