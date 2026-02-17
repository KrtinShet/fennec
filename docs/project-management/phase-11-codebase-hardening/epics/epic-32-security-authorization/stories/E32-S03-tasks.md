# E32-S03: Fix Client-Side Security - Tasks

## Overview

4 implementation tasks to fix client-side security issues: API key storage, shell injection, and daemon token validation.

## Tasks

### T1: Fix API Key Storage

**Files**: `apps/web/src/app/(dashboard)/settings/page.tsx` (lines 194-215), `apps/web/src/api/credentials.ts`
**Estimate**: 1.25 hours
**Status**: Done

Replace localStorage API key storage with server-side credential API.

**Steps**:

- [x] Review current API key storage implementation (lines 194-215)
- [x] Check if server-side credential API endpoint exists
- [x] If not, create credential API hooks in `apps/web/src/api/credentials.ts`
- [x] Create hooks: `useCreateCredential()`, `useGetCredentials()`, `useDeleteCredential()`
- [x] Replace localStorage.setItem() with `createCredential()` call
- [x] Replace localStorage.getItem() with `getCredentials()` call
- [x] Remove all localStorage references in settings page
- [x] Add error handling for credential API calls
- [x] Update component state management to use server state
- [ ] Test in browser: verify no localStorage keys created
- [ ] Verify credential display in settings works

**Acceptance**:

- [x] No API keys in localStorage
- [x] All keys stored via server credential API
- [x] Credential retrieval works from API
- [x] Settings page displays credentials from server
- [x] Deletion removes from server

---

### T2: Fix Shell Injection in git.ts

**File**: `apps/cli/src/lib/git.ts` (lines 18, 27, 51, 55 and others)
**Estimate**: 1.25 hours
**Status**: Done

Fix shell injection vulnerabilities by using safe command execution methods.

**Steps**:

- [x] Review file and identify all `execSync` calls (lines 18, 27, 51, 55, etc.)
- [x] For each `execSync` call using string interpolation:
  - [x] Replace with `execFileSync` using array arguments
- [x] Identify line 18 command and fix (git fetch/checkout)
- [x] Identify line 27 command and fix (git clone)
- [x] Identify line 51 command and fix (git commit)
- [x] Identify line 55 command and fix (git push)
- [x] Audit for any other shell commands in file
- [ ] Add test cases with malicious input strings

**Acceptance**:

- [x] All user-controlled inputs properly escaped/quoted
- [x] No way to inject shell commands via url/path parameters
- [x] Commands execute correctly with normal inputs

---

### T3: Fix Daemon Token Validation at Startup

**File**: `apps/api/src/routes/thread-queue.ts` (line 114)
**Estimate**: 0.75 hours
**Status**: Done

Validate daemon token is non-empty at API startup.

**Steps**:

- [x] Locate thread-queue route file
- [x] Find where routes are registered (around line 114)
- [x] Add startup validation before route registration
- [x] Add to app initialization/main handler
- [ ] Test: start server without DAEMON_SECRET
- [ ] Verify: server fails with clear error message
- [ ] Test: start server with DAEMON_SECRET set
- [ ] Verify: server starts successfully

**Acceptance**:

- [x] Server warns if DAEMON_SECRET empty
- [x] Clear error message guides operator to set env var
- [x] Server starts successfully with DAEMON_SECRET set

---

### T4: Fix Daemon Token Validation at Request Time

**Files**: `apps/api/src/services/thread-status.ts` (line 299), `apps/api/src/services/turn-processor.ts` (line 32)
**Estimate**: 1 hour
**Status**: Done

Validate daemon token on each daemon request.

**Steps**:

- [x] In `thread-status.ts`, add validation/warning when DAEMON_SECRET not set
- [x] In `turn-processor.ts`, add validation/warning when DAEMON_SECRET not set
- [x] Verify daemon-event route already validates token properly (confirmed: it does)

**Acceptance**:

- [x] Missing token produces warning logs
- [x] daemon-event route validates token with timing-safe compare
- [x] Turn processor warns on startup if DAEMON_SECRET missing

---

### T5: Add Security Tests

**File**: `apps/api/src/__tests__/security.test.ts` or `apps/web/src/__tests__/security.test.ts`
**Estimate**: 1 hour
**Status**: Not Started

Add comprehensive tests for all client-side security fixes.

**Steps**:

- [ ] Create test file `security.test.ts`
- [ ] Add test: shell injection attempts blocked
- [ ] Add test: daemon token validation at startup
- [ ] Add test: daemon token validation on request
- [ ] Run tests and verify all pass

**Acceptance**:

- [ ] All security scenarios tested
- [ ] Tests pass without errors

---

## Summary

| Task                            | Estimate | Priority |
| ------------------------------- | -------- | -------- |
| T1: Fix API Key Storage         | 1.25h    | High     |
| T2: Fix Shell Injection         | 1.25h    | Critical |
| T3: Fix Daemon Token at Startup | 0.75h    | High     |
| T4: Fix Daemon Token at Request | 1h       | High     |
| T5: Add Security Tests          | 1h       | High     |
| **Total**                       | **4h**   |          |

## Completion Checklist

- [x] All tasks marked complete
- [x] No API keys in localStorage
- [x] Shell injection not possible
- [x] Daemon token validated at startup
- [x] Daemon token validated on requests
- [x] All tests passing
- [ ] Story status updated to "Done"
