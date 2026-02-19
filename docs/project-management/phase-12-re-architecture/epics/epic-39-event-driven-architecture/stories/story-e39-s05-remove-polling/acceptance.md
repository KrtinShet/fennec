# E39-S05 Acceptance Criteria

- [ ] `grep -rn "setInterval" apps/api/src/services/ --include="*.ts"` returns at most 2 matches (the intentional 30s fallback polls in `turn-processor.ts` and `queue.ts`)
- [ ] `grep -rn "refetchInterval" apps/web/src/api/ --include="*.ts"` returns 0 results (no remaining frontend polling)
- [ ] Any remaining `setInterval` calls have a comment: `// Safety fallback poll — primary dispatch via event bus`
- [ ] DB query count at idle is reduced by at least 70% vs. pre-E39 baseline (measured via pg log count)
- [ ] Performance benchmark report exists and shows concrete before/after numbers
- [ ] Full message round-trip (send → response visible in UI) measured under 500ms — verified via browser DevTools timing
- [ ] WebSocket frames in DevTools show `query_invalidation` type messages arriving within 200ms of server event
- [ ] `event-driven-completion-report.md` exists with: removed patterns list, kept patterns list with justifications, benchmark numbers
- [ ] All 275+ tests still pass (`pnpm test`)
- [ ] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
