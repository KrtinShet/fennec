# E32 - Security & Authorization

**Status**: Not Started
**Priority**: HIGH
**Risk Level**: Data Exposure Risk
**Sprint**: Sprint 17 (Week 33-34)

## Overview

Close all authorization bypass vulnerabilities and fix security issues across API routes, services, CLI, and frontend. This epic addresses critical gaps where authenticated users can access resources outside their workspace, where services perform operations without ownership verification, and where client-side security practices are weak.

## Problem Statement

The codebase has three categories of security vulnerabilities:

1. **Authorization Bypass**: API routes allow any authenticated user to access/modify any resource by ID without verifying workspace membership
2. **Service-Level Ownership**: Service functions operate on bare resource IDs without verifying workspace/resource ownership
3. **Client-Side Security Issues**: API keys stored in localStorage, shell injection vectors in CLI git operations, empty daemon tokens

## Goals

- Close all identified authorization bypass vulnerabilities
- Add workspace/ownership checks to all service functions
- Fix client-side security issues (localStorage, shell injection, daemon token validation)
- Achieve 100% authorization coverage for protected resources

## Success Criteria

- [ ] All project and thread endpoints verify workspace membership
- [ ] All service functions verify resource ownership before modification/deletion
- [ ] API keys not stored in localStorage
- [ ] Shell injection not possible in git operations
- [ ] Daemon token validated as non-empty at startup
- [ ] Tests pass for all authorization checks
- [ ] Security audit confirms all vulnerabilities closed

## Stories

| Story   | Title                              | Status      | Sprint    | Estimate |
| ------- | ---------------------------------- | ----------- | --------- | -------- |
| E32-S01 | Fix Project & Thread Authorization | Not Started | Sprint 17 | 4h       |
| E32-S02 | Fix Service Ownership Checks       | Not Started | Sprint 17 | 4h       |
| E32-S03 | Fix Client-Side Security           | Not Started | Sprint 17 | 4h       |

## Dependencies

- None (independent security hardening)

## Technical Notes

- Focus on verifying `workspaceId` context in routes and services
- Use existing `verifyWorkspaceMembership()` pattern as template
- Update service signatures where needed to accept workspaceId
- Replace localStorage with server-side credential storage
- Validate and quote shell arguments in CLI git operations
- Validate daemon token at startup with clear error messages

## Risk Mitigation

- Security fixes are non-breaking for valid use cases
- Comprehensive test coverage prevents regressions
- Changes follow established authorization patterns
- No database schema changes required

## Timeline

**Week 33** (Days 1-5):

- Day 1-3: E32-S01 - Fix Project & Thread Authorization
- Day 3-5: E32-S02 - Fix Service Ownership Checks

**Week 34** (Days 1-2):

- Day 1-2: E32-S03 - Fix Client-Side Security

## Acceptance Criteria

- All routes/services have ownership verification
- Unauthorized access returns 403 status
- All tests pass
- No authorization bypass possible with valid session
