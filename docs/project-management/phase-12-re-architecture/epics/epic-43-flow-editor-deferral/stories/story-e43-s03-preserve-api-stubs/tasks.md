# E43-S03 Task Breakdown

## T1. Stub flow route handlers

- [x] Replace all handler implementations in `apps/api/src/routes/flow.ts` with 501 responses
- [x] Return JSON body: `{ "error": "Not Implemented", "message": "Flow Editor is deferred. See ADR-001.", "status": 501 }`
- [x] Preserve route path definitions (GET, POST, PUT, DELETE endpoints)
- [x] Add a comment header explaining the deferral with ADR reference

## T2. Remove flow service implementations

- [x] Gut `apps/api/src/services/flow.ts` — remove business logic, keep file as empty stub
- [x] Gut `apps/api/src/services/flow-engine.ts` — remove engine logic, keep file as empty stub
- [x] Remove any flow-related database queries from services
- [x] Remove flow-related imports from other services that may reference them

## T3. Update route tests

- [x] Update any existing flow route tests to expect 501 responses
- [x] Add a simple test verifying each flow endpoint returns 501
- [x] Remove tests for flow business logic that no longer exists
- [x] Verify `pnpm typecheck` and `pnpm test` pass cleanly

---

Total Estimate: 3 hours
