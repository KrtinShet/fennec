# Story E04-S01: Schema & Service

## Tasks

- [x] Create `thread_turn` Drizzle schema in `packages/db/src/schema/thread-turn.ts`
- [x] Export from `packages/db/src/schema/index.ts`
- [ ] Run `pnpm db:push` to create table
- [x] Add turn types to `apps/api/src/services/types.ts`
- [x] Create `apps/api/src/services/turn-processor.ts` (TurnProcessor class with polling, claiming, sandbox provisioning, daemon communication)
- [x] Wire `createMessage` in `apps/api/src/services/thread.ts` to auto-create a pending turn for user messages
- [x] Verify: `pnpm typecheck` passes (db + api packages clean; pre-existing utils errors unrelated)
