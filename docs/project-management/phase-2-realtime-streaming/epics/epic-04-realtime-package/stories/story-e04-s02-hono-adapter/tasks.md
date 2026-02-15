# E04-S02: Tasks

## T1: Create `packages/realtime/src/adapters/hono.ts` -- WebSocket upgrade handler

- [x] Create Hono-compatible WebSocket upgrade middleware
- [x] Handle HTTP -> WebSocket upgrade handshake
- [x] Use `hono/ws` or raw upgrade depending on Hono version
- [x] Return 426 (Upgrade Required) for non-WebSocket requests
- [x] Handle upgrade failures gracefully with logging
- [x] Export `createHonoWebSocketHandler(channelManager)` factory

## T2: Implement auth validation on WebSocket connect

- [x] Extract auth token from query parameter: `?token=<session_token>`
- [x] Validate token against Better Auth session
- [x] Extract user ID from validated session
- [x] Reject connections with invalid or expired tokens (close with 4001 code)
- [x] Attach user context to WebSocket connection for channel authorization
- [x] Validate user has access to requested channel (workspace membership check)

## T3: Implement channel routing from URL params to channel manager

- [x] Parse channel from URL path: `/ws/thread/:threadId`, `/ws/sandbox/:sandboxId`, `/ws/user`
- [x] Validate channel ID format
- [x] On connect: join the appropriate channel via channel manager
- [x] On disconnect: leave all channels
- [ ] Support subscribing to multiple channels from single connection (via message protocol)
- [x] Handle invalid channel IDs with close code 4002

## T4: Create `packages/realtime/src/index.ts` -- createRealtimeHandler() public API

- [x] Export `createRealtimeHandler(options)` as the main entry point
- [x] Options: `channelManager` (optional, creates default), `authValidator` function
- [x] Return object with `handler` (Hono route handler) and `channelManager` reference
- [x] Export all types needed by consumers
- [x] Document usage pattern in JSDoc comments

## T5: Wire into `apps/api/src/index.ts` as GET /ws route

- [x] Import `createRealtimeHandler` from `@fennec/realtime`
- [x] Register as `GET /ws/*` route in Hono app
- [x] Pass auth validation function that checks Better Auth sessions
- [x] Store `channelManager` reference for use by other services (daemon event broadcasting)
- [x] Add health check: `GET /ws/health` returns connection count
- [x] Log WebSocket connection events (connect, disconnect, error)
