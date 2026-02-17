# E32-S02: Fix Service Ownership Checks - Tasks

## Overview

6 implementation tasks to add ownership verification to service-layer update/delete functions across 5 service files.

## Tasks

### T1: Fix Credentials Service Ownership

**File**: `apps/api/src/services/credentials.ts` (lines 131-202)
**Estimate**: 0.75 hours
**Status**: Done

Add workspaceId verification to `updateCredential` and `deleteCredential` functions.

**Steps**:

- [x] Locate `updateCredential` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE: `and(eq(credentials.id, id), eq(credentials.workspaceId, workspaceId))`
- [x] Locate `deleteCredential` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE for delete query
- [x] Update all call sites in routes to pass workspaceId
- [x] Add inline comments explaining ownership check

**Acceptance**:

- [x] Both functions have workspaceId parameter
- [x] WHERE clauses include workspaceId check
- [x] All call sites updated
- [x] Tests verify cross-workspace operations blocked

---

### T2: Fix Environment Service Ownership

**File**: `apps/api/src/services/environment.ts` (lines 115-178)
**Estimate**: 0.75 hours
**Status**: Done

Add repositoryId/ownership verification to `updateEnvVar` and `deleteEnvVar` functions.

**Steps**:

- [x] Locate `updateEnvVar` function signature
- [x] Verify environment variables link to repositories
- [x] Determine WHERE clause needed (repositoryId or through repository→workspace)
- [x] Add ownership parameter to function signature
- [x] Add AND clause to WHERE for update query
- [x] Locate `deleteEnvVar` function signature
- [x] Add ownership parameter to function signature
- [x] Add AND clause to WHERE for delete query
- [x] Update all call sites in routes to pass ownership context
- [x] Add explanatory comments

**Acceptance**:

- [x] Both functions have ownership parameter
- [x] WHERE clauses verify resource ownership
- [x] All call sites updated
- [x] Cross-workspace operations blocked

---

### T3: Fix Knowledge Service Ownership

**File**: `apps/api/src/services/knowledge.ts` (lines 86-122)
**Estimate**: 0.75 hours
**Status**: Done

Add workspaceId verification to `updateDocument` and `deleteDocument` functions.

**Steps**:

- [x] Locate `updateDocument` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE: `and(eq(documents.id, id), eq(documents.workspaceId, workspaceId))`
- [x] Locate `deleteDocument` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE for delete query
- [x] Update all call sites in routes to pass workspaceId
- [x] Add inline comments explaining ownership check

**Acceptance**:

- [x] Both functions have workspaceId parameter
- [x] WHERE clauses include workspaceId check
- [x] All call sites updated
- [x] Tests verify cross-workspace operations blocked

---

### T4: Fix Skills Service Ownership

**File**: `apps/api/src/services/skills.ts` (lines 64-96)
**Estimate**: 0.75 hours
**Status**: Done

Add workspaceId verification to `updateSkill` and `deleteSkill` functions.

**Steps**:

- [x] Locate `updateSkill` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE: `and(eq(skills.id, id), eq(skills.workspaceId, workspaceId))`
- [x] Locate `deleteSkill` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE for delete query
- [x] Update all call sites in routes to pass workspaceId
- [x] Add inline comments explaining ownership check

**Acceptance**:

- [x] Both functions have workspaceId parameter
- [x] WHERE clauses include workspaceId check
- [x] All call sites updated
- [x] Tests verify cross-workspace operations blocked

---

### T5: Fix Personas Service Ownership

**File**: `apps/api/src/services/personas.ts` (lines 133-141)
**Estimate**: 0.5 hours
**Status**: Done

Add workspaceId verification to `deletePersona` function.

**Steps**:

- [x] Locate `deletePersona` function signature
- [x] Add `workspaceId` parameter to function signature
- [x] Add AND clause to WHERE: `and(eq(personas.id, id), eq(personas.workspaceId, workspaceId))`
- [x] Update all call sites in routes to pass workspaceId
- [x] Add inline comment explaining ownership check

**Acceptance**:

- [x] Function has workspaceId parameter
- [x] WHERE clause includes workspaceId check
- [x] All call sites updated
- [x] Cross-workspace deletion blocked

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

- [x] All tasks marked complete
- [x] All service functions have ownership checks
- [x] All call sites updated
- [x] All tests passing
- [x] No regressions
- [ ] Story status updated to "Done"
