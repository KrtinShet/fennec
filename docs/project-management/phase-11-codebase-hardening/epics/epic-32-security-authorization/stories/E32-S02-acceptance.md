# E32-S02: Fix Service Ownership Checks - Acceptance Criteria

## Functional Acceptance Criteria

### Credentials Service

**updateCredential(credentialId, updates, workspaceId)**

- [ ] Same-workspace update succeeds, returns updated credential
- [ ] Cross-workspace update fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

**deleteCredential(credentialId, workspaceId)**

- [ ] Same-workspace delete succeeds, returns deleted credential
- [ ] Cross-workspace delete fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

### Environment Service

**updateEnvVar(envVarId, updates, ownershipContext)**

- [ ] Same-workspace update succeeds, returns updated env var
- [ ] Cross-workspace update fails (no rows affected or throws error)
- [ ] Error handling appropriate
- [ ] Ownership parameter required in function signature

**deleteEnvVar(envVarId, ownershipContext)**

- [ ] Same-workspace delete succeeds, returns deleted env var
- [ ] Cross-workspace delete fails (no rows affected or throws error)
- [ ] Error handling appropriate
- [ ] Ownership parameter required in function signature

### Knowledge Service

**updateDocument(documentId, updates, workspaceId)**

- [ ] Same-workspace update succeeds, returns updated document
- [ ] Cross-workspace update fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

**deleteDocument(documentId, workspaceId)**

- [ ] Same-workspace delete succeeds, returns deleted document
- [ ] Cross-workspace delete fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

### Skills Service

**updateSkill(skillId, updates, workspaceId)**

- [ ] Same-workspace update succeeds, returns updated skill
- [ ] Cross-workspace update fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

**deleteSkill(skillId, workspaceId)**

- [ ] Same-workspace delete succeeds, returns deleted skill
- [ ] Cross-workspace delete fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

### Personas Service

**deletePersona(personaId, workspaceId)**

- [ ] Same-workspace delete succeeds, returns deleted persona
- [ ] Cross-workspace delete fails (no rows affected or throws error)
- [ ] Error message doesn't leak information about existence
- [ ] workspaceId parameter required in function signature

## Security Acceptance Criteria

### Ownership Verification

- [ ] All 9 identified functions have ownership checks
- [ ] Ownership checks use AND conditions (not separate queries)
- [ ] No way to bypass ownership check with valid credentials
- [ ] Cross-workspace operations consistently blocked
- [ ] Ownership verification happens before modification

### Query Construction

- [ ] WHERE clauses use `and()` helper for multiple conditions
- [ ] Ownership field in WHERE clause is correct (workspaceId or repositoryId)
- [ ] No dynamic SQL or string concatenation (uses Drizzle)
- [ ] Query results properly typed

### Defense-in-Depth

- [ ] Service layer provides independent security layer
- [ ] Routes also verify authorization (not relying solely on service)
- [ ] Service fails safely if route somehow passes unauthorized request
- [ ] Multiple authorization layers increase attack difficulty

### Error Handling

- [ ] No 500 errors from service ownership checks
- [ ] Graceful handling of missing ownership parameters
- [ ] Error messages don't reveal resource existence
- [ ] Logged errors provide debugging info without leaking data

## Testing Acceptance Criteria

### Unit Tests

- [ ] `updateCredential` with wrong workspaceId → no update
- [ ] `updateCredential` with correct workspaceId → update succeeds
- [ ] `deleteCredential` with wrong workspaceId → no delete
- [ ] `deleteCredential` with correct workspaceId → delete succeeds
- [ ] Same tests for all 9 functions
- [ ] At least 18 test cases (same-workspace and cross-workspace for each function)

### Multi-Workspace Test Fixtures

- [ ] Test fixtures create multiple workspaces
- [ ] Test fixtures create resources in different workspaces
- [ ] Test cases call functions with mismatched workspaceId
- [ ] No test isolation issues (fixtures cleaned up between tests)

### Integration Tests

- [ ] Service called from route with correct workspaceId → succeeds
- [ ] Service called from route with wrong workspaceId → fails
- [ ] Route handler correctly extracts and passes workspaceId
- [ ] End-to-end flow protects resources

### Error Case Testing

- [ ] Missing workspaceId parameter → error with clear message
- [ ] Invalid workspaceId → 0 rows affected (safe failure)
- [ ] Non-existent resource ID → 0 rows affected (safe failure)
- [ ] All error cases tested and handled

## Code Quality Acceptance Criteria

### Implementation

- [ ] All 9 functions follow same pattern (consistency)
- [ ] WHERE clauses use Drizzle `and()` helper
- [ ] No code duplication (DRY principle)
- [ ] Comments explain ownership verification logic
- [ ] Function signatures updated in `.d.ts` if applicable

### Type Safety

- [ ] TypeScript strict mode passes (no any types)
- [ ] Function parameter types correct and well-defined
- [ ] Return types unchanged from user perspective
- [ ] No type errors in route handlers calling updated services

### Call Site Updates

- [ ] All route handlers calling updated functions are updated
- [ ] workspaceId passed from route context
- [ ] No orphaned old-style calls remaining
- [ ] Search codebase confirms all call sites updated

### Documentation

- [ ] Comments explain why ownership check added
- [ ] Comments document new function signatures
- [ ] Service documentation updated if applicable
- [ ] No TODO/FIXME comments left

## Non-Regression Criteria

- [ ] All existing service tests still pass
- [ ] All existing route tests still pass
- [ ] No performance degradation (single query, no N+1)
- [ ] No changes to public route response format
- [ ] Authorized operations work exactly as before

## Sign-Off Checklist

**Developer Sign-Off**:

- [ ] All 9 functions have ownership checks
- [ ] All call sites updated
- [ ] All tests passing (unit and integration)
- [ ] Code review completed
- [ ] No security concerns raised

**QA Sign-Off**:

- [ ] Manual testing confirms cross-workspace operations blocked
- [ ] Manual testing confirms same-workspace operations work
- [ ] Error handling tested
- [ ] Performance acceptable

**Security Sign-Off**:

- [ ] Ownership verification pattern reviewed
- [ ] No bypass vectors identified
- [ ] Defense-in-depth approach verified
- [ ] Ready for production deployment

## Definition of Done

Story is complete when:

- All 9 service functions have ownership verification
- All route handlers updated to pass ownership context
- 100% test coverage of ownership checks
- All tests passing
- No regressions in existing functionality
- Code merged to main branch
