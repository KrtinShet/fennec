# E43-S03 Acceptance Criteria

- [x] All flow API endpoints return 501 Not Implemented with descriptive JSON body
- [x] Route path definitions are preserved (not deleted)
- [x] Response body references the ADR document
- [x] Flow service business logic is removed
- [x] No other services are broken by the removal of flow service logic
- [x] `pnpm typecheck` passes with no errors
- [x] `pnpm test` passes with updated expectations
