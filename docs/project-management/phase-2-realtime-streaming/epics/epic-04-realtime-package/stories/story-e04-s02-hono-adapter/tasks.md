# E04-S02: Tasks

## T1: Create `packages/realtime/src/adapters/hono.ts` -- WebSocket upgrade handler

- [ ] Create Hono-compatible WebSocket upgrade middleware
- [ ] Handle HTTP -> WebSocket upgrade handshake
- [ ] Use `hono/ws` or raw upgrade depending on Hono version
- [ ] Return 426 (Upgrade Required) for non-WebSocket requests
- [ ] Handle upgrade failures gracefully with logging
- [ ] Export `createHonoWebSocketHandler(channelManager)` factory

## T2: Implement auth validation on WebSocket connect

- [ ] Extract auth token from query parameter: `?token=<session_token>`
- [ ] Validate token against Better Auth session
- [ ] Extract user ID from validated session
- [ ] Reject connections with invalid or expired tokens (close with 4001 code)
- [ ] Attach user context to WebSocket connection for channel authorization
- [ ] Validate user has access to requested channel (workspace membership check)

## T3: Implement channel routing from URL params to channel manager

- [ ] Parse channel from URL path: `/ws/thread/:threadId`, `/ws/sandbox/:sandboxId`, `/ws/user`
- [ ] Validate channel ID format
- [ ] On connect: join the appropriate channel via channel manager
- [ ] On disconnect: leave all channels
- [ ] Support subscribing to multiple channels from single connection (via message protocol)
- [ ] Handle invalid channel IDs with close code 4002

## T4: Create `packages/realtime/src/index.ts` -- createRealtimeHandler() public API

- [ ] Export `createRealtimeHandler(options)` as the main entry point
- [ ] Options: `channelManager` (optional, creates default), `authValidator` function
- [ ] Return object with `handler` (Hono route handler) and `channelManager` reference
- [ ] Export all types needed by consumers
- [ ] Document usage pattern in JSDoc comments

## T5: Wire into `apps/api/src/index.ts` as GET /ws route

- [ ] Import `createRealtimeHandler` from `@fennec/realtime`
- [ ] Register as `GET /ws/*` route in Hono app
- [ ] Pass auth validation function that checks Better Auth sessions
- [ ] Store `channelManager` reference for use by other services (daemon event broadcasting)
- [ ] Add health check: `GET /ws/health` returns connection count
- [ ] Log WebSocket connection events (connect, disconnect, error)
