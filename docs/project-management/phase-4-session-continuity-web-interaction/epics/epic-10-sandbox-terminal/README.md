# E10: Sandbox Terminal (Web)

## Overview

Provide a web-based terminal that connects to the sandbox's shell, enabling power users to run commands directly in the agent's execution environment. Uses xterm.js in the browser with a WebSocket PTY proxy to the sandbox provider.

## Priority

MEDIUM -- Power user feature, not on critical path.

## Dependencies

- E04 (Realtime WebSocket) -- WebSocket channel for PTY I/O
- E01 (Sandbox Package) -- PTY creation via sandbox provider SDK

## Stories

| ID      | Story                                                                                      | Estimate       | Status      |
| ------- | ------------------------------------------------------------------------------------------ | -------------- | ----------- |
| E10-S01 | [Sandbox Channel & PTY Proxy](./stories/story-e10-s01-sandbox-channel-pty-proxy/README.md) | Week 9 Day 1-3 | Not Started |
| E10-S02 | [Terminal Panel Component](./stories/story-e10-s02-terminal-panel-component/README.md)     | Week 9 Day 3-5 | Not Started |
| E10-S03 | [Sandbox Keepalive & API](./stories/story-e10-s03-sandbox-keepalive-api/README.md)         | Week 9 Day 5   | Not Started |

## Technical Notes

- PTY proxy uses sandbox provider SDK (e.g., E2B: `sandbox.pty.create()`)
- WebSocket channel: `sandbox:<id>:<provider>` for namespace isolation
- xterm.js with `xterm-addon-fit` for responsive terminal sizing
- Keepalive pings extend sandbox timeout while terminal is active
- Idle cleanup after 5 minutes of inactivity
