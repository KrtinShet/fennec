# E32-S02: Fix Service Ownership Checks - Tasks

## Overview

6 implementation tasks to add ownership verification to service-layer update/delete functions across 5 service files.

## Tasks

### T1: Fix Credentials Service Ownership

**File**: `apps/api/src/services/credentials.ts` (lines 131-202)
**Estimate**: 0.75 hours
**Status**: Not Started

Add workspaceId verification to `updateCredential` and `deleteCredential` functions.

**Steps**:

- [ ] Locate `updateCredential` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE: `and(eq(credentials.id, id), eq(credentials.workspaceId, workspaceId))`
- [ ] Locate `deleteCredential` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE for delete query
- [ ] Update all call sites in routes to pass workspaceId
- [ ] Add inline comments explaining ownership check

**Acceptance**:

- [ ] Both functions have workspaceId parameter
- [ ] WHERE clauses include workspaceId check
- [ ] All call sites updated
- [ ] Tests verify cross-workspace operations blocked

**Notes**:

- Credentials tied to workspace via foreign key
- Check schema to confirm relationship
- Update route handlers before service changes

---

### T2: Fix Environment Service Ownership

**File**: `apps/api/src/services/environment.ts` (lines 115-178)
**Estimate**: 0.75 hours
**Status**: Not Started

Add repositoryId/ownership verification to `updateEnvVar` and `deleteEnvVar` functions.

**Steps**:

- [ ] Locate `updateEnvVar` function signature
- [ ] Verify environment variables link to repositories
- [ ] Determine WHERE clause needed (repositoryId or through repository→workspace)
- [ ] Add ownership parameter to function signature
- [ ] Add AND clause to WHERE for update query
- [ ] Locate `deleteEnvVar` function signature
- [ ] Add ownership parameter to function signature
- [ ] Add AND clause to WHERE for delete query
- [ ] Update all call sites in routes to pass ownership context
- [ ] Add explanatory comments

**Acceptance**:

- [ ] Both functions have ownership parameter
- [ ] WHERE clauses verify resource ownership
- [ ] All call sites updated
- [ ] Cross-workspace operations blocked

**Notes**:

- Environment variables may link to repositories
- Confirm ownership chain in schema
- Adjust WHERE clause based on actual relationships

---

### T3: Fix Knowledge Service Ownership

**File**: `apps/api/src/services/knowledge.ts` (lines 86-122)
**Estimate**: 0.75 hours
**Status**: Not Started

Add workspaceId verification to `updateDocument` and `deleteDocument` functions.

**Steps**:

- [ ] Locate `updateDocument` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE: `and(eq(documents.id, id), eq(documents.workspaceId, workspaceId))`
- [ ] Locate `deleteDocument` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE for delete query
- [ ] Update all call sites in routes to pass workspaceId
- [ ] Add inline comments explaining ownership check

**Acceptance**:

- [ ] Both functions have workspaceId parameter
- [ ] WHERE clauses include workspaceId check
- [ ] All call sites updated
- [ ] Tests verify cross-workspace operations blocked

**Notes**:

- Documents stored per workspace
- Verify schema for workspaceId field
- Update route handlers before service changes

---

### T4: Fix Skills Service Ownership

**File**: `apps/api/src/services/skills.ts` (lines 64-96)
**Estimate**: 0.75 hours
**Status**: Not Started

Add workspaceId verification to `updateSkill` and `deleteSkill` functions.

**Steps**:

- [ ] Locate `updateSkill` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE: `and(eq(skills.id, id), eq(skills.workspaceId, workspaceId))`
- [ ] Locate `deleteSkill` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE for delete query
- [ ] Update all call sites in routes to pass workspaceId
- [ ] Add inline comments explaining ownership check

**Acceptance**:

- [ ] Both functions have workspaceId parameter
- [ ] WHERE clauses include workspaceId check
- [ ] All call sites updated
- [ ] Tests verify cross-workspace operations blocked

**Notes**:

- Skills tied to workspace
- Verify schema for workspaceId field
- Update route handlers before service changes

---

### T5: Fix Personas Service Ownership

**File**: `apps/api/src/services/personas.ts` (lines 133-141)
**Estimate**: 0.5 hours
**Status**: Not Started

Add workspaceId verification to `deletePersona` function.

**Steps**:

- [ ] Locate `deletePersona` function signature
- [ ] Add `workspaceId` parameter to function signature
- [ ] Add AND clause to WHERE: `and(eq(personas.id, id), eq(personas.workspaceId, workspaceId))`
- [ ] Update all call sites in routes to pass workspaceId
- [ ] Add inline comment explaining ownership check

**Acceptance**:

- [ ] Function has workspaceId parameter
- [ ] WHERE clause includes workspaceId check
- [ ] All call sites updated
- [ ] Cross-workspace deletion blocked

**Notes**:

- Only deletePersona needs ownership check
- Verify schema for workspaceId field
- Update route handlers before service changes

---

### T6: Add Service Ownership Tests

**File**: `apps/api/src/__tests__/services.test.ts` or similar
**Estimate**: 1.5 hours
**Status**: Not Started

Add comprehensive tests verifying service-level ownership enforcement.

**Steps**:

- [ ] Create test file for service authorization scenarios
- [ ] Add test fixtures for multi-workspace data
- [ ] Test credentials cross-workspace update blocked
- [ ] Test credentials cross-workspace delete blocked
- [ ] Test credentials same-workspace operations succeed
- [ ] Test environment vars cross-workspace blocked
- [ ] Test environment vars same-workspace succeed
- [ ] Test knowledge docs cross-workspace blocked
- [ ] Test knowledge docs same-workspace succeed
- [ ] Test skills cross-workspace blocked
- [ ] Test skills same-workspace succeed
- [ ] Test personas cross-workspace delete blocked
- [ ] Test personas same-workspace delete succeeds
- [ ] Verify error handling (not null result vs error)
- [ ] Run tests and verify all pass

**Acceptance**:

- [ ] All cross-workspace operations return error or null
- [ ] All same-workspace operations succeed
- [ ] 100% coverage of ownership checks
- [ ] No regressions in existing tests

**Test Scenarios per Service**:

```
updateResource(id, updates, workspaceA) with resource in workspaceB → error/null
updateResource(id, updates, workspaceA) with resource in workspaceA → success
deleteResource(id, workspaceA) with resource in workspaceB → error/null
deleteResource(id, workspaceA) with resource in workspaceA → success
```

---

## Summary

| Task                        | Estimate | Priority |
| --------------------------- | -------- | -------- |
| T1: Fix Credentials Service | 0.75h    | High     |
| T2: Fix Environment Service | 0.75h    | High     |
| T3: Fix Knowledge Service   | 0.75h    | High     |
| T4: Fix Skills Service      | 0.75h    | High     |
| T5: Fix Personas Service    | 0.5h     | High     |
| T6: Add Service Tests       | 1.5h     | High     |
| **Total**                   | **4h**   |          |

## Completion Checklist

- [ ] All tasks marked complete
- [ ] All service functions have ownership checks
- [ ] All call sites updated
- [ ] All tests passing
- [ ] No regressions
- [ ] Story status updated to "Done"
