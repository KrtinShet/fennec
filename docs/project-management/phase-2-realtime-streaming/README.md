# Phase 2: Realtime & Streaming

## Overview

Phase 2 delivers the realtime infrastructure that enables live agent output streaming to the browser. It builds the WebSocket server with channel-based routing, integrates daemon events with realtime broadcasting, and upgrades the frontend to display live streaming agent output.

## Goals

- Build a channel-based WebSocket server for realtime event broadcasting
- Stream agent output from daemon events to connected browsers in real-time
- Deliver user-level notifications for thread, task, and sprint changes
- Upgrade the frontend WebSocket client and thread views for live streaming

## Epics

| ID  | Epic                                                                           | Priority | Dependencies | Sprint |
| --- | ------------------------------------------------------------------------------ | -------- | ------------ | ------ |
| E04 | [Realtime Package](./epics/epic-04-realtime-package/README.md)                 | HIGH     | E03          | SPR-03 |
| E05 | [Frontend WebSocket Integration](./epics/epic-05-frontend-websocket/README.md) | HIGH     | E04          | SPR-03 |

## Timeline

- **SPR-03** (Week 5-6): Realtime package + Frontend integration

## Success Criteria

- [ ] WebSocket server accepts connections with auth validation
- [ ] Channel manager handles room lifecycle with heartbeat
- [ ] Daemon events broadcast to thread channels in real-time
- [ ] User-level notifications broadcast for entity changes
- [ ] Frontend connects via WebSocket with auto-reconnect
- [ ] Thread view renders agent output incrementally as it streams
- [ ] Tool use/result events display with appropriate UI treatment
