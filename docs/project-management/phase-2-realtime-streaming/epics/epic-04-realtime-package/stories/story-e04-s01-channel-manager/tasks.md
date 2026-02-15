# E04-S01: Tasks

## T1: Create `packages/realtime/src/types.ts` -- channel and event types

- [x] Create `packages/realtime/package.json` with `@fennec/realtime` name
- [x] Create `packages/realtime/tsconfig.json` extending root config
- [x] Define `ChannelId` type as union: `ThreadChannelId`, `SandboxChannelId`, `UserChannelId`
- [x] Define `ThreadChannelId` as `thread:${string}` template literal type
- [x] Define `SandboxChannelId` as `sandbox:${string}:${string}` template literal type
- [x] Define `UserChannelId` as `user:${string}` template literal type
- [x] Add `parseChannelId(id: string)` utility to extract type and parameters

## T2: Create ThreadEvent, SandboxEvent, UserEvent type unions

- [x] Define `ThreadEvent` union: `AgentOutputEvent | StatusChangeEvent | TurnCompleteEvent`
- [x] Define `AgentOutputEvent` with fields: `type`, `content`, `messageType`, `timestamp`
- [x] Define `StatusChangeEvent` with fields: `type`, `fromStatus`, `toStatus`, `timestamp`
- [x] Define `TurnCompleteEvent` with fields: `type`, `sessionId`, `timestamp`
- [x] Define `SandboxEvent` union: `SandboxStatusEvent | SandboxLogEvent`
- [x] Define `UserEvent` union: `ThreadUpdateEvent | TaskUpdateEvent | SprintUpdateEvent`
- [x] Define `RealtimeMessage<T>` wrapper with `channel`, `event`, `timestamp` fields

## T3: Create `packages/realtime/src/channel-manager.ts`

- [x] Implement `ChannelManager` class
- [x] Maintain `channels: Map<ChannelId, Set<WebSocket>>` for room tracking
- [x] Implement `join(channelId, ws)` -- add connection to channel, create channel if needed
- [x] Implement `leave(channelId, ws)` -- remove connection, delete channel if empty
- [x] Implement `broadcast(channelId, event)` -- send event to all connections in channel
- [x] Implement `getConnectionCount(channelId)` for monitoring
- [x] Implement `getChannels()` to list active channels

## T4: Implement heartbeat (ping/pong every 30s, 3 missed -> close)

- [x] Start heartbeat interval on `ChannelManager` creation (30 second interval)
- [x] Send WebSocket ping frame to all connections every interval
- [x] Track `lastPong` timestamp per connection
- [x] Close connections that miss 3 consecutive pongs (90 seconds stale)
- [x] Clean up connection from all channels on close
- [x] Log stale connection closures with channel context

## T5: Implement idle cleanup (5min timeout for sandbox channels)

- [x] Track `lastActivity` timestamp per channel
- [x] Update `lastActivity` on any broadcast or join
- [x] Run cleanup interval every 60 seconds
- [x] Close sandbox channels idle for > 5 minutes
- [x] Close thread channels idle for > 30 minutes
- [x] User channels persist until all connections leave
- [x] Log channel cleanup for observability
