# E32-S03: Fix Client-Side Security - Acceptance Criteria

## Functional Acceptance Criteria

### API Key Storage

**Client-Side Storage**:

- [ ] No API keys stored in browser localStorage
- [ ] No API keys stored in sessionStorage
- [ ] No API keys stored in browser cookies (unless HttpOnly, Secure, SameSite)
- [ ] Browser dev tools localStorage inspection shows no credentials

**Server-Side Storage via API**:

- [ ] `POST /api/credentials` creates and stores API key on server
- [ ] `GET /api/credentials` retrieves credential list for user
- [ ] `DELETE /api/credentials/:id` removes credential from server
- [ ] Credentials are encrypted at rest on server
- [ ] Only user who created credential can retrieve it
- [ ] Settings page displays credentials from server, not localStorage

**Settings Page Integration**:

- [ ] Save API key button calls server API (not localStorage)
- [ ] Display API keys section pulls from server (not localStorage)
- [ ] Delete API key removes from server (not localStorage)
- [ ] Page reloads show credentials from server
- [ ] No loss of credentials on browser clear cache

### Shell Injection Prevention

**Git Command Safety**:

- [ ] `git clone` command uses safe argument passing
- [ ] `git clone` command properly escapes/quotes repository URL
- [ ] `git clone` command properly escapes/quotes target directory
- [ ] Git checkout/pull/push commands properly escaped
- [ ] All interpolated values in shell commands are quoted/escaped

**Injection Attack Prevention**:

- [ ] URL with `; rm -rf /` doesn't execute injected command
- [ ] Path with `; touch /tmp/pwned` doesn't create files
- [ ] Ref with `"; malicious` doesn't execute injection
- [ ] Normal commands still work correctly
- [ ] File paths with spaces handled correctly
- [ ] File paths with special characters handled correctly

**Shell Execution Pattern**:

- [ ] Using `execSync` with array arguments OR
- [ ] Using shell-escape library for all interpolations OR
- [ ] Both: array args for some commands, escaping for others
- [ ] Consistent pattern applied throughout file

### Daemon Token Validation at Startup

**Environment Variable Check**:

- [ ] API server startup checks DAEMON_SECRET env var
- [ ] Startup fails if DAEMON_SECRET not set
- [ ] Startup fails if DAEMON_SECRET is empty string
- [ ] Startup fails if DAEMON_SECRET is only whitespace
- [ ] Clear error message guides operator
- [ ] Error message explains impact of missing token
- [ ] Error message suggests how to set env var

**Error Behavior**:

- [ ] Server refuses to start and doesn't attempt binding
- [ ] Log shows clear error before shutdown
- [ ] Process exits with non-zero exit code
- [ ] No partial startup (routes/listeners don't bind)

### Daemon Token Validation at Request Time

**Request Header Validation**:

- [ ] Requests without `X-Daemon-Token` header get 401 Unauthorized
- [ ] Requests with empty `X-Daemon-Token` get 401 Unauthorized
- [ ] Requests with whitespace-only token get 401 Unauthorized
- [ ] Requests with valid token proceed normally
- [ ] Token validation happens before processing

**Response Behavior**:

- [ ] 401 response includes error message (but not token value)
- [ ] Error doesn't leak valid token format
- [ ] Error doesn't leak whether token was missing vs invalid
- [ ] Successful requests return normal response

**Service-Level Validation**:

- [ ] `thread-status.ts` validates daemon token
- [ ] `turn-processor.ts` validates daemon token
- [ ] Both services return 401 for invalid token
- [ ] Both services process normally for valid token

## Security Acceptance Criteria

### Credential Confidentiality

- [ ] API keys never visible in network requests (except in body/auth header)
- [ ] API keys never stored client-side
- [ ] API keys only transmitted over HTTPS
- [ ] No API key logging or error messages
- [ ] Credential API requires authentication
- [ ] Users can only access their own credentials

### Command Injection Prevention

- [ ] No way to inject shell commands via URL parameter
- [ ] No way to inject shell commands via path parameter
- [ ] No way to inject shell commands via git reference
- [ ] All user inputs properly escaped before shell execution
- [ ] Special shell characters (`;`, `|`, `&`, `$`, etc.) don't break out
- [ ] OWASP CWE-78 (OS Command Injection) mitigated

### Daemon Authentication

- [ ] Daemon cannot authenticate without DAEMON_SECRET
- [ ] Empty DAEMON_SECRET effectively disables daemon
- [ ] Token validation prevents unauthorized daemon events
- [ ] Daemon token not stored or transmitted insecurely
- [ ] Missing token clearly rejects request (not silent failure)

### Information Disclosure

- [ ] Error messages don't reveal whether resource exists
- [ ] Error messages don't reveal valid token format
- [ ] Error messages don't include stack traces
- [ ] Logs don't contain credential values
- [ ] Logs don't contain sensitive command parameters

## Testing Acceptance Criteria

### Unit Tests

**API Key Storage Tests**:

- [ ] localStorage.setItem never called with credentials
- [ ] sessionStorage.setItem never called with credentials
- [ ] `useCreateCredential` hook called to save keys
- [ ] `useGetCredentials` hook called to retrieve keys
- [ ] `useDeleteCredential` hook called to delete keys

**Shell Injection Tests**:

- [ ] Injection attempt with `; rm -rf /` → command doesn't execute
- [ ] Injection attempt with `&& touch /tmp/pwned` → doesn't succeed
- [ ] Injection attempt with `| cat /etc/passwd` → doesn't execute
- [ ] Injection attempt with `$(command)` → doesn't execute
- [ ] Injection attempt with backticks `` `command` `` → doesn't execute
- [ ] Normal commands execute correctly
- [ ] Paths with spaces handled correctly

**Daemon Token Tests**:

- [ ] Startup without DAEMON_SECRET → error
- [ ] Startup with empty DAEMON_SECRET → error
- [ ] Startup with DAEMON_SECRET="" → error
- [ ] Startup with valid DAEMON_SECRET → success
- [ ] Request without token header → 401
- [ ] Request with empty token → 401
- [ ] Request with whitespace token → 401
- [ ] Request with valid token → 200

### Integration Tests

- [ ] End-to-end credential save/retrieve flow
- [ ] End-to-end git operation with special characters in path
- [ ] End-to-end daemon event processing with valid token
- [ ] Daemon event rejected with invalid token

### Security-Specific Tests

- [ ] Test with OWASP injection payloads
- [ ] Test with unicode special characters
- [ ] Test with very long inputs
- [ ] Test with null bytes (if applicable)

## Code Quality Acceptance Criteria

### Implementation

- [ ] Shell escaping library properly imported
- [ ] Shell escaping applied consistently to all interpolations
- [ ] Inline comments explain why escaping needed
- [ ] Startup validation logic is clear and maintainable
- [ ] No code duplication in token validation

### Type Safety

- [ ] TypeScript strict mode passes (no any types)
- [ ] API hook return types properly defined
- [ ] Error types properly handled
- [ ] No type errors in components or services

### Documentation

- [ ] Comments explain security rationale
- [ ] Comments document token validation requirements
- [ ] Code explains why credentials stored server-side
- [ ] No TODO/FIXME comments left

### Naming

- [ ] Function names clearly indicate security purpose
- [ ] Variable names descriptive (not "temp" or "data")
- [ ] Hook names follow project conventions
- [ ] Consistent naming across all three fixes

## Non-Regression Criteria

- [ ] Settings page looks and functions the same for authorized users
- [ ] Git operations work normally with normal inputs
- [ ] Daemon event processing works normally with valid token
- [ ] No performance degradation from escaping
- [ ] No changes to API response formats
- [ ] Existing tests still pass

## Sign-Off Checklist

**Developer Sign-Off**:

- [ ] All 3 security issues fixed
- [ ] All code follows escaping/validation patterns
- [ ] All tests passing (unit and integration)
- [ ] Code review completed
- [ ] No security concerns raised by reviewer

**QA Sign-Off**:

- [ ] Manual testing confirms no localhost localStorage keys
- [ ] Manual testing confirms shell injection attempts fail
- [ ] Manual testing confirms daemon token required
- [ ] Manual testing confirms normal operations work
- [ ] Performance acceptable
- [ ] Error messages appropriate

**Security Sign-Off**:

- [ ] Shell escaping library reviewed and approved
- [ ] Token validation logic reviewed
- [ ] Credential storage approach reviewed
- [ ] No OWASP Top 10 violations remain
- [ ] Ready for production deployment

## Definition of Done

Story is complete when:

- API keys stored server-side, not in localStorage
- Shell injection not possible in git operations
- Daemon token validated at startup and request time
- All tests passing (security, unit, integration)
- No regressions in existing functionality
- Security sign-off received
- Code merged to main branch
