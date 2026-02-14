# E04-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Channel types are well-defined

- [ ] All channel ID formats parse correctly via `parseChannelId()`
- [ ] Event types are properly discriminated unions
- [ ] Types compile without errors via `pnpm typecheck`

### AC2: Channel manager handles room lifecycle

- [ ] `join()` creates a channel and adds the connection
- [ ] `leave()` removes the connection and deletes empty channels
- [ ] `broadcast()` sends events to all connections in the channel
- [ ] Multiple connections can join the same channel

### AC3: Heartbeat detects stale connections

- [ ] Connections that stop responding to pings are closed after 90 seconds
- [ ] Closed connections are removed from all channels
- [ ] Active connections with timely pongs remain open

### AC4: Idle channels are cleaned up

- [ ] Sandbox channels idle > 5 minutes are closed
- [ ] Thread channels idle > 30 minutes are closed
- [ ] Cleanup does not affect channels with recent activity

### AC5: Package is importable

- [ ] `import { ChannelManager, ThreadEvent } from "@fennec/realtime"` works
- [ ] Package builds without errors
