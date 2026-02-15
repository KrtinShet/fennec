# Story E04-S02: Turn Processor (New)

> Renamed from "Queue Refactor" — we're creating a new `TurnProcessor` instead of modifying the existing `ThreadQueueProcessor`. They are loosely coupled.

## Tasks

- [x] Add `TurnProcessorConfig` type to `apps/api/src/services/types.ts`
- [x] Create `apps/api/src/services/turn-processor.ts` with `TurnProcessor` class
- [x] TurnProcessor polls `thread_turn WHERE status = 'pending'` with `FOR UPDATE SKIP LOCKED`
- [x] Separate concurrency limits per workspace (default: 2 concurrent chat turns)
- [x] Retry logic: max 3 retries with backoff [3s, 10s, 30s]
- [x] Send to daemon with `permissionMode: "plan"` mapped to daemon protocol
- [x] Start `TurnProcessor` in `apps/api/src/index.ts` alongside existing queue processor
- [x] Verify: `pnpm typecheck` and `pnpm build` pass
