# E04-S01: Tasks

## T1: Create `packages/realtime/src/types.ts` -- channel and event types

- [ ] Create `packages/realtime/package.json` with `@fennec/realtime` name
- [ ] Create `packages/realtime/tsconfig.json` extending root config
- [ ] Define `ChannelId` type as union: `ThreadChannelId`, `SandboxChannelId`, `UserChannelId`
- [ ] Define `ThreadChannelId` as `thread:${string}` template literal type
- [ ] Define `SandboxChannelId` as `sandbox:${string}:${string}` template literal type
- [ ] Define `UserChannelId` as `user:${string}` template literal type
- [ ] Add `parseChannelId(id: string)` utility to extract type and parameters

## T2: Create ThreadEvent, SandboxEvent, UserEvent type unions

- [ ] Define `ThreadEvent` union: `AgentOutputEvent | StatusChangeEvent | TurnCompleteEvent`
- [ ] Define `AgentOutputEvent` with fields: `type`, `content`, `messageType`, `timestamp`
- [ ] Define `StatusChangeEvent` with fields: `type`, `fromStatus`, `toStatus`, `timestamp`
- [ ] Define `TurnCompleteEvent` with fields: `type`, `sessionId`, `timestamp`
- [ ] Define `SandboxEvent` union: `SandboxStatusEvent | SandboxLogEvent`
- [ ] Define `UserEvent` union: `ThreadUpdateEvent | TaskUpdateEvent | SprintUpdateEvent`
- [ ] Define `RealtimeMessage<T>` wrapper with `channel`, `event`, `timestamp` fields

## T3: Create `packages/realtime/src/channel-manager.ts`

- [ ] Implement `ChannelManager` class
- [ ] Maintain `channels: Map<ChannelId, Set<WebSocket>>` for room tracking
- [ ] Implement `join(channelId, ws)` -- add connection to channel, create channel if needed
- [ ] Implement `leave(channelId, ws)` -- remove connection, delete channel if empty
- [ ] Implement `broadcast(channelId, event)` -- send event to all connections in channel
- [ ] Implement `getConnectionCount(channelId)` for monitoring
- [ ] Implement `getChannels()` to list active channels

## T4: Implement heartbeat (ping/pong every 30s, 3 missed -> close)

- [ ] Start heartbeat interval on `ChannelManager` creation (30 second interval)
- [ ] Send WebSocket ping frame to all connections every interval
- [ ] Track `lastPong` timestamp per connection
- [ ] Close connections that miss 3 consecutive pongs (90 seconds stale)
- [ ] Clean up connection from all channels on close
- [ ] Log stale connection closures with channel context

## T5: Implement idle cleanup (5min timeout for sandbox channels)

- [ ] Track `lastActivity` timestamp per channel
- [ ] Update `lastActivity` on any broadcast or join
- [ ] Run cleanup interval every 60 seconds
- [ ] Close sandbox channels idle for > 5 minutes
- [ ] Close thread channels idle for > 30 minutes
- [ ] User channels persist until all connections leave
- [ ] Log channel cleanup for observability
