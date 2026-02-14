# E07-S01: Branch Management & Git Operations

## Description

Implement branch naming conventions and core git operations that run within sandboxed environments. This includes generating consistent branch names from thread metadata, performing blobless clones for faster setup, and syncing with upstream before agent execution.

## Sprint

SPR-04 (Week 7 Day 1-2)

## Dependencies

- E06 (GitHub App & Auth) -- installation tokens for push access
- E01 (Sandbox Package) -- git operations execute inside sandboxes

## Deliverables

- `apps/api/src/services/branch-naming.ts` -- branch name generation
- `apps/api/src/services/git-operations.ts` -- git commands within sandbox

## Files Modified/Created

- `apps/api/src/services/branch-naming.ts`
- `apps/api/src/services/git-operations.ts`
