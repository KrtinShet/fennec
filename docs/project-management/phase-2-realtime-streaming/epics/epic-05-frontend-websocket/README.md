# E05: Frontend WebSocket Integration

## Overview

This epic upgrades the existing frontend WebSocket client and thread views to support live streaming of agent output. It connects the frontend to the realtime server built in E04, enabling incremental rendering of agent work, tool use visualization, and real-time status updates without polling.

## Priority

HIGH -- Completes the user-facing realtime experience.

## Dependencies

- E04 (Realtime Package) -- WebSocket server must be operational

## Stories

| ID      | Story                                                                                 | Estimate       | Status      |
| ------- | ------------------------------------------------------------------------------------- | -------------- | ----------- |
| E05-S01 | [WebSocket Client Upgrade](./stories/story-e05-s01-websocket-client/README.md)        | Week 5 Day 3-5 | Not Started |
| E05-S02 | [Thread View Live Streaming](./stories/story-e05-s02-thread-live-streaming/README.md) | Week 6 Day 1-2 | Not Started |

## Technical Notes

- Existing WebSocket client: `apps/web/src/lib/websocket.ts`
- Existing WebSocket context: `apps/web/src/contexts/websocket-context.tsx`
- Must integrate with TanStack React Query for cache invalidation on events
- Follow existing hook patterns in `apps/web/src/api/`
