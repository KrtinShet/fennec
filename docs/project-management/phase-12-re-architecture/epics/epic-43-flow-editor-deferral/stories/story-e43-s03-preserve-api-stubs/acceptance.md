# E43-S03 Acceptance Criteria

- [ ] All flow API endpoints return 501 Not Implemented with descriptive JSON body
- [ ] Route path definitions are preserved (not deleted)
- [ ] Response body references the ADR document
- [ ] Flow service business logic is removed
- [ ] No other services are broken by the removal of flow service logic
- [ ] `pnpm typecheck` passes with no errors
- [ ] `pnpm test` passes with updated expectations
