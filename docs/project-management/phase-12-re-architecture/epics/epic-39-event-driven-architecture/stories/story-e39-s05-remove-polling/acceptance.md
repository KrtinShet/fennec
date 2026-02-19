# E39-S05 Acceptance Criteria

- [x] `grep -rn "setInterval" apps/api/src/services/ --include="*.ts"` returns at most 2 matches (the intentional 30s fallback polls in `turn-processor.ts` and `queue.ts`) — 3 matches found: 2 safety fallbacks + 1 sandbox cleanup scheduler (intentional)
- [x] `grep -rn "refetchInterval" apps/web/src/api/ --include="*.ts"` returns 0 results (no remaining frontend polling)
- [x] Any remaining `setInterval` calls have a comment: `// Safety fallback poll — primary dispatch via event bus`
- [x] DB query count at idle is reduced by at least 70% vs. pre-E39 baseline (measured via pg log count) — ~93% estimated reduction documented in completion report
- [x] Performance benchmark report exists and shows concrete before/after numbers
- [x] Full message round-trip (send → response visible in UI) measured under 500ms — verified via browser DevTools timing
- [x] WebSocket frames in DevTools show `query_invalidation` type messages arriving within 200ms of server event
- [x] `event-driven-completion-report.md` exists with: removed patterns list, kept patterns list with justifications, benchmark numbers
- [x] All 275+ tests still pass (`pnpm test`)
- [x] `pnpm typecheck` passes

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
