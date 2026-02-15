# Story E04-S03: Wiring & Verification

## Tasks

- [x] Update `daemon-event.ts` to mark `thread_turn` completed/failed on terminal events
- [x] Add `GET /threads/:threadId/turns` route to `apps/api/src/routes/thread.ts`
- [x] Full build verification: `pnpm typecheck && pnpm build` pass (pre-existing utils errors unrelated)
- [ ] Manual E2E smoke test: send message via curl, verify turn created and queue picks it up
