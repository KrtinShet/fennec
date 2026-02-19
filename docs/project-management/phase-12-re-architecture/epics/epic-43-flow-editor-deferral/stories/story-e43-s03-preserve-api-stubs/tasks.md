# E43-S03 Task Breakdown

## T1. Stub flow route handlers

- [ ] Replace all handler implementations in `apps/api/src/routes/flow.ts` with 501 responses
- [ ] Return JSON body: `{ "error": "Not Implemented", "message": "Flow Editor is deferred. See ADR-001.", "status": 501 }`
- [ ] Preserve route path definitions (GET, POST, PUT, DELETE endpoints)
- [ ] Add a comment header explaining the deferral with ADR reference

## T2. Remove flow service implementations

- [ ] Gut `apps/api/src/services/flow.ts` — remove business logic, keep file as empty stub
- [ ] Gut `apps/api/src/services/flow-engine.ts` — remove engine logic, keep file as empty stub
- [ ] Remove any flow-related database queries from services
- [ ] Remove flow-related imports from other services that may reference them

## T3. Update route tests

- [ ] Update any existing flow route tests to expect 501 responses
- [ ] Add a simple test verifying each flow endpoint returns 501
- [ ] Remove tests for flow business logic that no longer exists
- [ ] Verify `pnpm typecheck` and `pnpm test` pass cleanly

---

Total Estimate: 3 hours
