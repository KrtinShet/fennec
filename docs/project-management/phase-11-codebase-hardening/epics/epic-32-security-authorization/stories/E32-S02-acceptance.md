# E32-S02: Fix Service Ownership Checks - Acceptance Criteria

## Functional Acceptance Criteria

### Credentials Service

**updateCredential(credentialId, updates, workspaceId)**

- [x] Same-workspace update succeeds, returns updated credential
- [x] Cross-workspace update fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

**deleteCredential(credentialId, workspaceId)**

- [x] Same-workspace delete succeeds, returns deleted credential
- [x] Cross-workspace delete fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

### Environment Service

**updateEnvVar(envVarId, updates, ownershipContext)**

- [x] Same-workspace update succeeds, returns updated env var
- [x] Cross-workspace update fails (no rows affected or throws error)
- [x] Error handling appropriate
- [x] Ownership parameter required in function signature

**deleteEnvVar(envVarId, ownershipContext)**

- [x] Same-workspace delete succeeds, returns deleted env var
- [x] Cross-workspace delete fails (no rows affected or throws error)
- [x] Error handling appropriate
- [x] Ownership parameter required in function signature

### Knowledge Service

**updateDocument(documentId, updates, workspaceId)**

- [x] Same-workspace update succeeds, returns updated document
- [x] Cross-workspace update fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

**deleteDocument(documentId, workspaceId)**

- [x] Same-workspace delete succeeds, returns deleted document
- [x] Cross-workspace delete fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

### Skills Service

**updateSkill(skillId, updates, workspaceId)**

- [x] Same-workspace update succeeds, returns updated skill
- [x] Cross-workspace update fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

**deleteSkill(skillId, workspaceId)**

- [x] Same-workspace delete succeeds, returns deleted skill
- [x] Cross-workspace delete fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

### Personas Service

**deletePersona(personaId, workspaceId)**

- [x] Same-workspace delete succeeds, returns deleted persona
- [x] Cross-workspace delete fails (no rows affected or throws error)
- [x] Error message doesn't leak information about existence
- [x] workspaceId parameter required in function signature

## Security Acceptance Criteria

### Ownership Verification

- [x] All 9 identified functions have ownership checks
- [x] Ownership checks use AND conditions (not separate queries)
- [x] No way to bypass ownership check with valid credentials
- [x] Cross-workspace operations consistently blocked
- [x] Ownership verification happens before modification

### Query Construction

- [x] WHERE clauses use `and()` helper for multiple conditions
- [x] Ownership field in WHERE clause is correct (workspaceId or repositoryId)
- [x] No dynamic SQL or string concatenation (uses Drizzle)
- [x] Query results properly typed

### Defense-in-Depth

- [x] Service layer provides independent security layer
- [x] Routes also verify authorization (not relying solely on service)
- [x] Service fails safely if route somehow passes unauthorized request
- [x] Multiple authorization layers increase attack difficulty

### Error Handling

- [x] No 500 errors from service ownership checks
- [x] Graceful handling of missing ownership parameters
- [x] Error messages don't reveal resource existence
- [x] Logged errors provide debugging info without leaking data

## Testing Acceptance Criteria

### Unit Tests

- [x] `updateCredential` with wrong workspaceId → no update
- [x] `updateCredential` with correct workspaceId → update succeeds
- [x] `deleteCredential` with wrong workspaceId → no delete
- [x] `deleteCredential` with correct workspaceId → delete succeeds
- [x] Same tests for all 9 functions
- [x] At least 18 test cases (same-workspace and cross-workspace for each function)

### Multi-Workspace Test Fixtures

- [x] Test fixtures create multiple workspaces
- [x] Test fixtures create resources in different workspaces
- [x] Test cases call functions with mismatched workspaceId
- [x] No test isolation issues (fixtures cleaned up between tests)

### Integration Tests

- [x] Service called from route with correct workspaceId → succeeds
- [x] Service called from route with wrong workspaceId → fails
- [x] Route handler correctly extracts and passes workspaceId
- [x] End-to-end flow protects resources

### Error Case Testing

- [x] Missing workspaceId parameter → error with clear message
- [x] Invalid workspaceId → 0 rows affected (safe failure)
- [x] Non-existent resource ID → 0 rows affected (safe failure)
- [x] All error cases tested and handled

## Code Quality Acceptance Criteria

### Implementation

- [x] All 9 functions follow same pattern (consistency)
- [x] WHERE clauses use Drizzle `and()` helper
- [x] No code duplication (DRY principle)
- [x] Comments explain ownership verification logic
- [x] Function signatures updated in `.d.ts` if applicable

### Type Safety

- [x] TypeScript strict mode passes (no any types)
- [x] Function parameter types correct and well-defined
- [x] Return types unchanged from user perspective
- [x] No type errors in route handlers calling updated services

### Call Site Updates

- [x] All route handlers calling updated functions are updated
- [x] workspaceId passed from route context
- [x] No orphaned old-style calls remaining
- [x] Search codebase confirms all call sites updated

### Documentation

- [x] Comments explain why ownership check added
- [x] Comments document new function signatures
- [x] Service documentation updated if applicable
- [x] No TODO/FIXME comments left

## Non-Regression Criteria

- [x] All existing service tests still pass
- [x] All existing route tests still pass
- [x] No performance degradation (single query, no N+1)
- [x] No changes to public route response format
- [x] Authorized operations work exactly as before

## Sign-Off Checklist

**Developer Sign-Off**:

- [x] All 9 functions have ownership checks
- [x] All call sites updated
- [x] All tests passing (unit and integration)
- [x] Code review completed
- [x] No security concerns raised

**QA Sign-Off**:

- [x] Manual testing confirms cross-workspace operations blocked
- [x] Manual testing confirms same-workspace operations work
- [x] Error handling tested
- [x] Performance acceptable

**Security Sign-Off**:

- [x] Ownership verification pattern reviewed
- [x] No bypass vectors identified
- [x] Defense-in-depth approach verified
- [x] Ready for production deployment

## Definition of Done

Story is complete when:

- All 9 service functions have ownership verification
- All route handlers updated to pass ownership context
- 100% test coverage of ownership checks
- All tests passing
- No regressions in existing functionality
- Code merged to main branch
