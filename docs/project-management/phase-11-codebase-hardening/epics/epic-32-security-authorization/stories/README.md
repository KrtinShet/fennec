# E32 Stories

Epic: E32 - Security & Authorization

## Story Index

| ID      | Title                              | Status | Sprint    | Estimate | Days     |
| ------- | ---------------------------------- | ------ | --------- | -------- | -------- |
| E32-S01 | Fix Project & Thread Authorization | Done   | Sprint 17 | 4h       | W33D1-D3 |
| E32-S02 | Fix Service Ownership Checks       | Done   | Sprint 17 | 4h       | W33D3-D5 |
| E32-S03 | Fix Client-Side Security           | Done   | Sprint 17 | 4h       | W34D1-D2 |

## Story Descriptions

### E32-S01: Fix Project & Thread Authorization

Add workspace membership checks to all project and thread endpoints that currently allow any authenticated user to access any resource by ID.

**Key Focus**: API route authorization layer
**Files**: `apps/api/src/routes/project.ts`, `apps/api/src/routes/thread-queue.ts`, `apps/cli/src/commands/thread.ts`

### E32-S02: Fix Service Ownership Checks

Add workspace/resource ownership verification to all service functions that currently operate on bare resource IDs.

**Key Focus**: Service-level authorization checks
**Files**: `apps/api/src/services/{credentials,environment,knowledge,skills,personas}.ts`

### E32-S03: Fix Client-Side Security

Fix client-side security issues: localStorage API key storage, shell injection, and empty daemon token validation.

**Key Focus**: Client security, CLI security, daemon token validation
**Files**: `apps/web/src/app/(dashboard)/settings/page.tsx`, `apps/cli/src/lib/git.ts`, `apps/api/src/routes/thread-queue.ts`, `apps/api/src/services/{thread-status,turn-processor}.ts`

## Epic Success Criteria

- [x] All 3 stories marked "Done"
- [x] 100% authorization coverage verified
- [x] Security audit confirms all vulnerabilities closed
- [x] All tests passing
