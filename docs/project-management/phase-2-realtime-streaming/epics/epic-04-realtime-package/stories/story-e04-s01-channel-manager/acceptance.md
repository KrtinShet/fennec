# E04-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Channel types are well-defined

- [x] All channel ID formats parse correctly via `parseChannelId()`
- [x] Event types are properly discriminated unions
- [x] Types compile without errors via `pnpm typecheck`

### AC2: Channel manager handles room lifecycle

- [x] `join()` creates a channel and adds the connection
- [x] `leave()` removes the connection and deletes empty channels
- [x] `broadcast()` sends events to all connections in the channel
- [x] Multiple connections can join the same channel

### AC3: Heartbeat detects stale connections

- [x] Connections that stop responding to pings are closed after 90 seconds
- [x] Closed connections are removed from all channels
- [x] Active connections with timely pongs remain open

### AC4: Idle channels are cleaned up

- [x] Sandbox channels idle > 5 minutes are closed
- [x] Thread channels idle > 30 minutes are closed
- [x] Cleanup does not affect channels with recent activity

### AC5: Package is importable

- [x] `import { ChannelManager, ThreadEvent } from "@fennec/realtime"` works
- [x] Package builds without errors
