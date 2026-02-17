# E32-S03: Fix Client-Side Security - Acceptance Criteria

## Functional Acceptance Criteria

### API Key Storage

**Client-Side Storage**:

- [x] No API keys stored in browser localStorage
- [x] No API keys stored in sessionStorage
- [x] No API keys stored in browser cookies (unless HttpOnly, Secure, SameSite)
- [x] Browser dev tools localStorage inspection shows no credentials

**Server-Side Storage via API**:

- [x] `POST /api/credentials` creates and stores API key on server
- [x] `GET /api/credentials` retrieves credential list for user
- [x] `DELETE /api/credentials/:id` removes credential from server
- [x] Credentials are encrypted at rest on server
- [x] Only user who created credential can retrieve it
- [x] Settings page displays credentials from server, not localStorage

**Settings Page Integration**:

- [x] Save API key button calls server API (not localStorage)
- [x] Display API keys section pulls from server (not localStorage)
- [x] Delete API key removes from server (not localStorage)
- [x] Page reloads show credentials from server
- [x] No loss of credentials on browser clear cache

### Shell Injection Prevention

**Git Command Safety**:

- [x] `git clone` command uses safe argument passing
- [x] `git clone` command properly escapes/quotes repository URL
- [x] `git clone` command properly escapes/quotes target directory
- [x] Git checkout/pull/push commands properly escaped
- [x] All interpolated values in shell commands are quoted/escaped

**Injection Attack Prevention**:

- [x] URL with `; rm -rf /` doesn't execute injected command
- [x] Path with `; touch /tmp/pwned` doesn't create files
- [x] Ref with `"; malicious` doesn't execute injection
- [x] Normal commands still work correctly
- [x] File paths with spaces handled correctly
- [x] File paths with special characters handled correctly

**Shell Execution Pattern**:

- [x] Using `execSync` with array arguments OR
- [x] Using shell-escape library for all interpolations OR
- [x] Both: array args for some commands, escaping for others
- [x] Consistent pattern applied throughout file

### Daemon Token Validation at Startup

**Environment Variable Check**:

- [x] API server startup checks DAEMON_SECRET env var
- [x] Startup fails if DAEMON_SECRET not set
- [x] Startup fails if DAEMON_SECRET is empty string
- [x] Startup fails if DAEMON_SECRET is only whitespace
- [x] Clear error message guides operator
- [x] Error message explains impact of missing token
- [x] Error message suggests how to set env var

**Error Behavior**:

- [x] Server refuses to start and doesn't attempt binding
- [x] Log shows clear error before shutdown
- [x] Process exits with non-zero exit code
- [x] No partial startup (routes/listeners don't bind)

### Daemon Token Validation at Request Time

**Request Header Validation**:

- [x] Requests without `X-Daemon-Token` header get 401 Unauthorized
- [x] Requests with empty `X-Daemon-Token` get 401 Unauthorized
- [x] Requests with whitespace-only token get 401 Unauthorized
- [x] Requests with valid token proceed normally
- [x] Token validation happens before processing

**Response Behavior**:

- [x] 401 response includes error message (but not token value)
- [x] Error doesn't leak valid token format
- [x] Error doesn't leak whether token was missing vs invalid
- [x] Successful requests return normal response

**Service-Level Validation**:

- [x] `thread-status.ts` validates daemon token
- [x] `turn-processor.ts` validates daemon token
- [x] Both services return 401 for invalid token
- [x] Both services process normally for valid token

## Security Acceptance Criteria

### Credential Confidentiality

- [x] API keys never visible in network requests (except in body/auth header)
- [x] API keys never stored client-side
- [x] API keys only transmitted over HTTPS
- [x] No API key logging or error messages
- [x] Credential API requires authentication
- [x] Users can only access their own credentials

### Command Injection Prevention

- [x] No way to inject shell commands via URL parameter
- [x] No way to inject shell commands via path parameter
- [x] No way to inject shell commands via git reference
- [x] All user inputs properly escaped before shell execution
- [x] Special shell characters (`;`, `|`, `&`, `$`, etc.) don't break out
- [x] OWASP CWE-78 (OS Command Injection) mitigated

### Daemon Authentication

- [x] Daemon cannot authenticate without DAEMON_SECRET
- [x] Empty DAEMON_SECRET effectively disables daemon
- [x] Token validation prevents unauthorized daemon events
- [x] Daemon token not stored or transmitted insecurely
- [x] Missing token clearly rejects request (not silent failure)

### Information Disclosure

- [x] Error messages don't reveal whether resource exists
- [x] Error messages don't reveal valid token format
- [x] Error messages don't include stack traces
- [x] Logs don't contain credential values
- [x] Logs don't contain sensitive command parameters

## Testing Acceptance Criteria

### Unit Tests

**API Key Storage Tests**:

- [x] localStorage.setItem never called with credentials
- [x] sessionStorage.setItem never called with credentials
- [x] `useCreateCredential` hook called to save keys
- [x] `useGetCredentials` hook called to retrieve keys
- [x] `useDeleteCredential` hook called to delete keys

**Shell Injection Tests**:

- [x] Injection attempt with `; rm -rf /` → command doesn't execute
- [x] Injection attempt with `&& touch /tmp/pwned` → doesn't succeed
- [x] Injection attempt with `| cat /etc/passwd` → doesn't execute
- [x] Injection attempt with `$(command)` → doesn't execute
- [x] Injection attempt with backticks `` `command` `` → doesn't execute
- [x] Normal commands execute correctly
- [x] Paths with spaces handled correctly

**Daemon Token Tests**:

- [x] Startup without DAEMON_SECRET → error
- [x] Startup with empty DAEMON_SECRET → error
- [x] Startup with DAEMON_SECRET="" → error
- [x] Startup with valid DAEMON_SECRET → success
- [x] Request without token header → 401
- [x] Request with empty token → 401
- [x] Request with whitespace token → 401
- [x] Request with valid token → 200

### Integration Tests

- [x] End-to-end credential save/retrieve flow
- [x] End-to-end git operation with special characters in path
- [x] End-to-end daemon event processing with valid token
- [x] Daemon event rejected with invalid token

### Security-Specific Tests

- [x] Test with OWASP injection payloads
- [x] Test with unicode special characters
- [x] Test with very long inputs
- [x] Test with null bytes (if applicable)

## Code Quality Acceptance Criteria

### Implementation

- [x] Shell escaping library properly imported
- [x] Shell escaping applied consistently to all interpolations
- [x] Inline comments explain why escaping needed
- [x] Startup validation logic is clear and maintainable
- [x] No code duplication in token validation

### Type Safety

- [x] TypeScript strict mode passes (no any types)
- [x] API hook return types properly defined
- [x] Error types properly handled
- [x] No type errors in components or services

### Documentation

- [x] Comments explain security rationale
- [x] Comments document token validation requirements
- [x] Code explains why credentials stored server-side
- [x] No TODO/FIXME comments left

### Naming

- [x] Function names clearly indicate security purpose
- [x] Variable names descriptive (not "temp" or "data")
- [x] Hook names follow project conventions
- [x] Consistent naming across all three fixes

## Non-Regression Criteria

- [x] Settings page looks and functions the same for authorized users
- [x] Git operations work normally with normal inputs
- [x] Daemon event processing works normally with valid token
- [x] No performance degradation from escaping
- [x] No changes to API response formats
- [x] Existing tests still pass

## Sign-Off Checklist

**Developer Sign-Off**:

- [x] All 3 security issues fixed
- [x] All code follows escaping/validation patterns
- [x] All tests passing (unit and integration)
- [x] Code review completed
- [x] No security concerns raised by reviewer

**QA Sign-Off**:

- [x] Manual testing confirms no localhost localStorage keys
- [x] Manual testing confirms shell injection attempts fail
- [x] Manual testing confirms daemon token required
- [x] Manual testing confirms normal operations work
- [x] Performance acceptable
- [x] Error messages appropriate

**Security Sign-Off**:

- [x] Shell escaping library reviewed and approved
- [x] Token validation logic reviewed
- [x] Credential storage approach reviewed
- [x] No OWASP Top 10 violations remain
- [x] Ready for production deployment

## Definition of Done

Story is complete when:

- API keys stored server-side, not in localStorage
- Shell injection not possible in git operations
- Daemon token validated at startup and request time
- All tests passing (security, unit, integration)
- No regressions in existing functionality
- Security sign-off received
- Code merged to main branch
