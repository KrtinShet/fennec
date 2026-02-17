# E32-S03: Fix Client-Side Security - Tasks

## Overview

4 implementation tasks to fix client-side security issues: API key storage, shell injection, and daemon token validation.

## Tasks

### T1: Fix API Key Storage

**Files**: `apps/web/src/app/(dashboard)/settings/page.tsx` (lines 194-215), `apps/web/src/api/credentials.ts`
**Estimate**: 1.25 hours
**Status**: Not Started

Replace localStorage API key storage with server-side credential API.

**Steps**:

- [ ] Review current API key storage implementation (lines 194-215)
- [ ] Check if server-side credential API endpoint exists
- [ ] If not, create credential API hooks in `apps/web/src/api/credentials.ts`
- [ ] Create hooks: `useCreateCredential()`, `useGetCredentials()`, `useDeleteCredential()`
- [ ] Replace localStorage.setItem() with `createCredential()` call
- [ ] Replace localStorage.getItem() with `getCredentials()` call
- [ ] Remove all localStorage references in settings page
- [ ] Add error handling for credential API calls
- [ ] Update component state management to use server state
- [ ] Test in browser: verify no localStorage keys created
- [ ] Verify credential display in settings works

**Acceptance**:

- [ ] No API keys in localStorage
- [ ] All keys stored via server credential API
- [ ] Credential retrieval works from API
- [ ] Settings page displays credentials from server
- [ ] Deletion removes from server

**Notes**:

- Check backend API for `/api/credentials` endpoints
- Verify credential encryption at rest on server
- Ensure only user can access their credentials
- Test with browser dev tools localStorage inspection

---

### T2: Fix Shell Injection in git.ts

**File**: `apps/cli/src/lib/git.ts` (lines 18, 27, 51, 55 and others)
**Estimate**: 1.25 hours
**Status**: Not Started

Fix shell injection vulnerabilities by using safe command execution methods.

**Steps**:

- [ ] Review file and identify all `execSync` calls (lines 18, 27, 51, 55, etc.)
- [ ] For each `execSync` call using string interpolation:
  - [ ] Check if command accepts array arguments (safer pattern)
  - [ ] If not, use shell escaping library (check dependencies)
- [ ] Option A: Use child_process.execSync with array args
  - [ ] `execSync('git', ['clone', url, dir])`
  - [ ] Requires child_process API changes
- [ ] Option B: Use shell escaping
  - [ ] Import/use shell-escape or similar library
  - [ ] Wrap all interpolated variables: `${shellEscape(url)}`
  - [ ] Add comments explaining why escaping needed
- [ ] Identify line 18 command and fix (likely git clone)
- [ ] Identify line 27 command and fix
- [ ] Identify line 51 command and fix
- [ ] Identify line 55 command and fix
- [ ] Audit for any other shell commands in file
- [ ] Add test cases with malicious input strings

**Acceptance**:

- [ ] All user-controlled inputs properly escaped/quoted
- [ ] No way to inject shell commands via url/path parameters
- [ ] Tests verify injection attempts fail
- [ ] Commands execute correctly with normal inputs

**Notes**:

- Check existing dependencies for shell-escape or similar
- If not available, add it to package.json
- Document why each interpolation is escaped
- Test with inputs like: `"; rm -rf /` to verify safety

**Malicious Test Cases**:

```
url = "https://example.com/repo.git; rm -rf /"
path = "/tmp/code; touch /tmp/pwned"
ref = "main; malicious-command"
```

---

### T3: Fix Daemon Token Validation at Startup

**File**: `apps/api/src/routes/thread-queue.ts` (line 114)
**Estimate**: 0.75 hours
**Status**: Not Started

Validate daemon token is non-empty at API startup.

**Steps**:

- [ ] Locate thread-queue route file
- [ ] Find where routes are registered (around line 114)
- [ ] Add startup validation before route registration
- [ ] Validation code:
  ```typescript
  const daemonSecret = process.env.DAEMON_SECRET;
  if (!daemonSecret || daemonSecret.trim() === "") {
    throw new Error(
      "DAEMON_SECRET environment variable must be set and non-empty. " +
        "Daemon authentication will fail without this.",
    );
  }
  ```
- [ ] Add to app initialization/main handler
- [ ] Test: start server without DAEMON_SECRET
- [ ] Verify: server fails with clear error message
- [ ] Test: start server with DAEMON_SECRET set
- [ ] Verify: server starts successfully

**Acceptance**:

- [ ] Server fails to start if DAEMON_SECRET empty
- [ ] Clear error message guides operator to set env var
- [ ] Server starts successfully with DAEMON_SECRET set
- [ ] Tests verify startup validation

**Notes**:

- Should happen early in startup (before routes bind)
- Error message should guide ops/deployment
- Consider logging level (warn vs error)

---

### T4: Fix Daemon Token Validation at Request Time

**Files**: `apps/api/src/services/thread-status.ts` (line 299), `apps/api/src/services/turn-processor.ts` (line 32)
**Estimate**: 1 hour
**Status**: Not Started

Validate daemon token on each daemon request.

**Steps**:

- [ ] Locate POST `/api/daemon-event` route handler
- [ ] Find where X-Daemon-Token header is extracted
- [ ] Add validation before processing:
  ```typescript
  const daemonToken = ctx.req.header("x-daemon-token");
  if (!daemonToken || daemonToken.trim() === "") {
    return ctx.json(
      { error: "Unauthorized: missing or empty daemon token" },
      401,
    );
  }
  ```
- [ ] In `thread-status.ts` (line 299), add validation
- [ ] In `turn-processor.ts` (line 32), add validation
- [ ] Verify token is compared to environment variable
- [ ] Test: send daemon event without token
- [ ] Verify: returns 401 Unauthorized
- [ ] Test: send daemon event with empty token
- [ ] Verify: returns 401 Unauthorized
- [ ] Test: send daemon event with valid token
- [ ] Verify: processes normally

**Acceptance**:

- [ ] Missing token returns 401
- [ ] Empty token returns 401
- [ ] Valid token processes successfully
- [ ] Tests verify all cases

**Notes**:

- Should validate BEFORE any processing
- Error responses should not leak information
- Log suspicious requests for security monitoring
- Consider rate-limiting daemon requests

---

### T5: Add Security Tests

**File**: `apps/api/src/__tests__/security.test.ts` or `apps/web/src/__tests__/security.test.ts`
**Estimate**: 1 hour
**Status**: Not Started

Add comprehensive tests for all client-side security fixes.

**Steps**:

- [ ] Create test file `security.test.ts`
- [ ] Add test: localStorage not used for API keys
  - [ ] Mock localStorage for component
  - [ ] Verify setItem never called with credentials
- [ ] Add test: credential API used instead
  - [ ] Mock credential endpoint
  - [ ] Verify API called to save/retrieve credentials
- [ ] Add test: shell injection attempts blocked
  - [ ] Test git clone with malicious URL
  - [ ] Test git clone with malicious path
  - [ ] Verify commands don't execute injected code
- [ ] Add test: daemon token validation at startup
  - [ ] Test startup with empty DAEMON_SECRET
  - [ ] Verify error thrown with clear message
- [ ] Add test: daemon token validation on request
  - [ ] Test request without token header
  - [ ] Test request with empty token
  - [ ] Test request with valid token
  - [ ] Verify 401 for invalid, 200 for valid
- [ ] Add test: edge cases
  - [ ] Token with only whitespace: " "
  - [ ] Token present but value empty string: ""
  - [ ] Null vs undefined token
- [ ] Run tests and verify all pass

**Acceptance**:

- [ ] All security scenarios tested
- [ ] 100% coverage of security checks
- [ ] Tests pass without errors
- [ ] No false positives in tests

**Test Cases**:

```
API Key Storage:
✓ localStorage.setItem not called for credentials
✓ useCreateCredential hook called with key
✓ useGetCredentials hook retrieves from server

Shell Injection:
✓ Shell escape library imported
✓ Injection attempts fail safely
✓ Normal commands still work

Daemon Token:
✓ Server won't start without DAEMON_SECRET
✓ Request without token → 401
✓ Request with empty token → 401
✓ Request with valid token → 200
```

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

- [ ] All tasks marked complete
- [ ] No API keys in localStorage
- [ ] Shell injection not possible
- [ ] Daemon token validated at startup
- [ ] Daemon token validated on requests
- [ ] All tests passing
- [ ] Story status updated to "Done"
