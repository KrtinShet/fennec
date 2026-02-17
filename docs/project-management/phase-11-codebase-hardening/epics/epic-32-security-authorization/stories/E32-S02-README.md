# E32-S02: Fix Service Ownership Checks

**Status**: Not Started
**Sprint**: Sprint 17
**Estimate**: 4 hours
**Days**: Week 33 Days 3-5

## Story Summary

Add workspace/resource ownership verification to all service functions that currently operate on bare resource IDs without checking if the resource belongs to the user's workspace. This ensures that even if a route somehow passes unauthorized access, the service layer prevents cross-workspace resource modification.

## Problem Statement

The services layer lacks ownership verification in critical update/delete functions:

- Credentials service allows updating/deleting any credential by ID
- Environment service allows updating/deleting any env var by ID
- Knowledge service allows updating/deleting any document by ID
- Skills service allows updating/deleting any skill by ID
- Personas service allows deleting any persona by ID

This creates a security risk where a compromised route or middleware bypass could allow cross-workspace resource manipulation at the service layer.

## Goals

- Add workspace/ownership checks to all service update/delete functions
- Ensure service layer enforces multi-tenant isolation independently
- Prevent cross-workspace resource access through service calls
- Maintain backward compatibility for valid operations

## Acceptance Criteria

- [ ] `updateCredential` verifies workspaceId matches
- [ ] `deleteCredential` verifies workspaceId matches
- [ ] `updateEnvVar` verifies repositoryId/workspaceId matches
- [ ] `deleteEnvVar` verifies repositoryId/workspaceId matches
- [ ] `updateDocument` verifies workspaceId matches
- [ ] `deleteDocument` verifies workspaceId matches
- [ ] `updateSkill` verifies workspaceId matches
- [ ] `deleteSkill` verifies workspaceId matches
- [ ] `deletePersona` verifies workspaceId matches
- [ ] All tests pass verifying cross-workspace blocks
- [ ] No regression in authorized operations

## Technical Details

### Files to Modify

1. **apps/api/src/services/credentials.ts** (lines 131-202)
   - Add `workspaceId` parameter to `updateCredential`
   - Add `workspaceId` parameter to `deleteCredential`
   - Add WHERE clause: `AND eq(credentials.workspaceId, workspaceId)`

2. **apps/api/src/services/environment.ts** (lines 115-178)
   - Add `repositoryId` parameter to `updateEnvVar`
   - Add `repositoryId` parameter to `deleteEnvVar`
   - Add WHERE clause verifying repo ownership

3. **apps/api/src/services/knowledge.ts** (lines 86-122)
   - Add `workspaceId` parameter to `updateDocument`
   - Add `workspaceId` parameter to `deleteDocument`
   - Add WHERE clause: `AND eq(documents.workspaceId, workspaceId)`

4. **apps/api/src/services/skills.ts** (lines 64-96)
   - Add `workspaceId` parameter to `updateSkill`
   - Add `workspaceId` parameter to `deleteSkill`
   - Add WHERE clause: `AND eq(skills.workspaceId, workspaceId)`

5. **apps/api/src/services/personas.ts** (lines 133-141)
   - Add `workspaceId` parameter to `deletePersona`
   - Add WHERE clause: `AND eq(personas.workspaceId, workspaceId)`

### Implementation Pattern

Add workspace context to WHERE clauses:

```typescript
// Before
const result = await db
  .update(credentials)
  .set(updates)
  .where(eq(credentials.id, credentialId))
  .returning();

// After
const result = await db
  .update(credentials)
  .set(updates)
  .where(
    and(
      eq(credentials.id, credentialId),
      eq(credentials.workspaceId, workspaceId),
    ),
  )
  .returning();
```

### Route-Level Updates

Routes calling these services must pass workspaceId:

```typescript
// Extract workspaceId from request context
const workspaceId = ctx.get("workspaceId"); // or from resource lookup

// Pass to service
await updateCredential(credentialId, updates, workspaceId);
```

## Related Issues

- Authorization Audit findings: service-layer ownership checks
- Defense-in-depth: multiple authorization layers
- Security compliance: principle of least privilege

## Testing Strategy

- Unit tests verify cross-workspace operations blocked
- Unit tests verify same-workspace operations succeed
- Integration tests verify ownership enforcement end-to-end
- Error cases: verify thrown when workspace doesn't match

## Notes

- This adds a second authorization layer (defense-in-depth)
- Service signature changes may affect multiple call sites
- Update all route handlers calling these services
- No database schema changes needed (fields already exist)
