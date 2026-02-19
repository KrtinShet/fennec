# Polling Audit — E39 Event-Driven Architecture

Audit of all polling patterns in the codebase that the event bus will replace or optimize.

## API Server Polling

### 1. TurnProcessor (`apps/api/src/services/turn-processor.ts`)

| Detail        | Value                                                                                     |
| ------------- | ----------------------------------------------------------------------------------------- |
| Line          | 51                                                                                        |
| Pattern       | `setInterval(() => this.tick(), this.config.pollIntervalMs)`                              |
| Interval      | `DEFAULT_POLL_INTERVAL_MS = 2000` (2 seconds)                                             |
| Purpose       | Polls DB for `pending` thread turns, dispatches to daemon for processing                  |
| Concurrency   | `DEFAULT_MAX_CONCURRENT = 2` per workspace                                                |
| Retry         | `MAX_RETRIES = 3`, `RETRY_DELAYS_MS = [3_000, 10_000, 30_000]`                            |
| Event replace | `turn_created` event via PG NOTIFY replaces the 2s DB poll; processor subscribes to event |

### 2. ThreadQueueProcessor (`apps/api/src/services/queue.ts`)

| Detail        | Value                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| Line          | 107                                                                                  |
| Pattern       | `setInterval(() => this.tick(), this.config.pollIntervalMs)`                         |
| Interval      | `DEFAULT_POLL_INTERVAL_MS = 2000` (2 seconds)                                        |
| Purpose       | Polls DB for queued tasks, dispatches to daemon with per-workspace rate limiting     |
| Concurrency   | `DEFAULT_MAX_CONCURRENT = 3`                                                         |
| Rate limit    | Token bucket: 5 tokens, refill every 60s per workspace                               |
| Event replace | `task_queued` event via PG NOTIFY replaces the 2s DB poll; queue subscribes to event |

## Frontend Polling

### 3. Flow Run Steps (`apps/web/src/api/flow.ts`)

| Detail        | Value                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------- |
| Line          | 119                                                                                             |
| Pattern       | `refetchInterval: 3000` (TanStack Query)                                                        |
| Interval      | 3000ms (3 seconds)                                                                              |
| Purpose       | Polls for flow run step updates while a flow is executing                                       |
| Event replace | `query_invalidation` event pushed via WebSocket replaces polling; client invalidates on receive |

### 4. Sandbox Terminal Keepalive (`apps/web/src/hooks/use-sandbox-terminal.ts`)

| Detail        | Value                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Line          | 68                                                                                                 |
| Pattern       | `setInterval(async () => { fetch(...keepalive...) }, ...)`                                         |
| Purpose       | Sends periodic keepalive POST to prevent sandbox from hibernating while terminal is open           |
| Event replace | **No replacement needed** — keepalive is an active heartbeat signal, not a state poll. Keep as-is. |

## Daemon Polling

### 5. Process Alive Check (`packages/daemon/src/runtime.ts`)

| Detail        | Value                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------- |
| Line          | 258                                                                                           |
| Pattern       | `setInterval(() => { process.kill(pid, 0) }, 2000)`                                           |
| Interval      | 2000ms (2 seconds)                                                                            |
| Purpose       | Fallback check if spawned Claude CLI process is still alive (catches zombie / detached procs) |
| Event replace | **No replacement needed** — OS-level process liveness check cannot use PG events. Keep as-is. |

### 6. Daemon Uptime Heartbeat (`packages/daemon/src/daemon.ts`)

| Detail        | Value                                                                       |
| ------------- | --------------------------------------------------------------------------- |
| Line          | 109                                                                         |
| Pattern       | `setInterval(() => { logger.info("Daemon Heartbeat", ...) }, interval)`     |
| Purpose       | Periodic log of daemon uptime for observability                             |
| Event replace | **No replacement needed** — logging heartbeat, not a data poll. Keep as-is. |

## Realtime Infrastructure Polling

### 7. ChannelManager Heartbeat (`packages/realtime/src/channel-manager.ts`)

| Detail        | Value                                                                               |
| ------------- | ----------------------------------------------------------------------------------- |
| Line          | 138                                                                                 |
| Pattern       | `setInterval(() => { ws.ping?.() }, HEARTBEAT_INTERVAL_MS)`                         |
| Interval      | `HEARTBEAT_INTERVAL_MS = 30_000` (30 seconds)                                       |
| Purpose       | WebSocket keepalive pings, detects stale connections after 90s                      |
| Event replace | **No replacement needed** — WebSocket heartbeats are standard protocol. Keep as-is. |

### 8. ChannelManager Idle Cleanup (`packages/realtime/src/channel-manager.ts`)

| Detail        | Value                                                                          |
| ------------- | ------------------------------------------------------------------------------ |
| Line          | 180                                                                            |
| Pattern       | `setInterval(() => { ... cleanup idle channels ... }, IDLE_CHECK_INTERVAL_MS)` |
| Interval      | `IDLE_CHECK_INTERVAL_MS = 60_000` (60 seconds)                                 |
| Purpose       | Removes idle sandbox channels (5 min) and thread channels (30 min)             |
| Event replace | **No replacement needed** — housekeeping timer, not a data poll. Keep as-is.   |

## Summary

| #   | Location                  | Interval | Replaceable | Event Type           |
| --- | ------------------------- | -------- | ----------- | -------------------- |
| 1   | turn-processor.ts         | 2s       | Yes         | `turn_created`       |
| 2   | queue.ts                  | 2s       | Yes         | `task_queued`        |
| 3   | flow.ts (refetchInterval) | 3s       | Yes         | `query_invalidation` |
| 4   | use-sandbox-terminal.ts   | periodic | No          | N/A (keepalive)      |
| 5   | daemon/runtime.ts         | 2s       | No          | N/A (process check)  |
| 6   | daemon/daemon.ts          | periodic | No          | N/A (log heartbeat)  |
| 7   | channel-manager.ts (ping) | 30s      | No          | N/A (WS heartbeat)   |
| 8   | channel-manager.ts (idle) | 60s      | No          | N/A (housekeeping)   |

**3 polling patterns are replaceable** by the event bus. The remaining 5 are infrastructure heartbeats/keepalives that should stay as-is.
