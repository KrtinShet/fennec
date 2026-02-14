# E04: Realtime Package

## Overview

The realtime package (`packages/realtime`) provides the WebSocket infrastructure for broadcasting events to connected clients. It implements a channel-based architecture where clients subscribe to specific channels (thread, sandbox, user) and receive targeted events. The package includes connection management, heartbeat monitoring, and a Hono WebSocket adapter for the API server.

## Priority

HIGH -- Needed for live agent output streaming to the browser.

## Dependencies

- E03 (API Execution Services) -- daemon events must exist to broadcast

## Stories

| ID      | Story                                                                             | Estimate       | Status      |
| ------- | --------------------------------------------------------------------------------- | -------------- | ----------- |
| E04-S01 | [Channel Manager & Types](./stories/story-e04-s01-channel-manager/README.md)      | Week 5 Day 1-2 | Not Started |
| E04-S02 | [Hono WebSocket Adapter](./stories/story-e04-s02-hono-adapter/README.md)          | Week 5 Day 2-3 | Not Started |
| E04-S03 | [Thread Channel Implementation](./stories/story-e04-s03-thread-channel/README.md) | Week 5 Day 3-4 | Not Started |
| E04-S04 | [User Channel Implementation](./stories/story-e04-s04-user-channel/README.md)     | Week 5 Day 4-5 | Not Started |

## Technical Notes

- Package lives at `packages/realtime/`
- Uses `@fennec/realtime` naming convention
- Existing WebSocket client at `apps/web/src/lib/websocket.ts` will be upgraded in E05
- Heartbeat interval: 30 seconds, 3 missed = close connection
- Channel ID format: `thread:<id>`, `sandbox:<id>:<provider>`, `user:<id>`
