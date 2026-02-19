# E39-S01 Acceptance Criteria

- [ ] `packages/realtime/src/events.types.ts` exists with at least 9 typed event shapes as a discriminated union
- [ ] `packages/realtime/src/channels.ts` exports `channelFor()` function and at least 5 channel name patterns
- [ ] `packages/realtime/src/event-bus.types.ts` defines `IEventBus`, `PgEventBus`, `LocalEventBus`, and `CompositeEventBus` interface shapes (TypeScript only — no implementation yet)
- [ ] `docs/system-design/event-bus-architecture.md` exists with: event flow diagram, channel naming table, failure handling section, and technology decision record
- [ ] Polling audit document lists at least 4 distinct polling locations with file paths and line numbers
- [ ] `pnpm typecheck` passes — all new `.types.ts` files have no errors
- [ ] Architecture document reviewed by team lead and approved before E39-S02 begins

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
