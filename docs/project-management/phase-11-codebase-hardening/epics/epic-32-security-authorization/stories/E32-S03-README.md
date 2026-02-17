# E32-S03: Fix Client-Side Security

**Status**: Not Started
**Sprint**: Sprint 17
**Estimate**: 4 hours
**Days**: Week 34 Days 1-2

## Story Summary

Fix three critical client-side security issues: API keys stored in localStorage, shell injection vulnerabilities in CLI git operations, and empty daemon token validation. These represent common attack vectors that could compromise API security, enable command injection, and bypass daemon authentication.

## Problem Statement

The codebase has three client-side security issues:

1. **API Key Storage**: `apps/web/src/app/(dashboard)/settings/page.tsx` stores API keys in browser localStorage instead of server-side credential storage
2. **Shell Injection**: `apps/cli/src/lib/git.ts` uses string interpolation in shell commands without escaping, enabling command injection attacks
3. **Empty Daemon Token**: API routes accept daemon events with empty/missing `DAEMON_SECRET` validation, bypassing authentication

These issues violate security best practices and expose the system to credential theft, command injection, and authentication bypass.

## Goals

- Move API key storage from localStorage to server-side credential API
- Fix shell injection in CLI git operations through proper argument quoting/escaping
- Validate daemon token is non-empty at startup and request time
- Ensure all client-side operations follow security best practices

## Acceptance Criteria

- [ ] API keys not stored in localStorage
- [ ] API keys stored/retrieved via server-side credential API
- [ ] Shell injection not possible in git operations
- [ ] All git commands properly escaped/quoted
- [ ] Daemon token validation at startup returns error if empty
- [ ] Daemon token validation at request time rejects empty tokens
- [ ] All tests pass for each fix
- [ ] No API key data leaked in browser storage

## Technical Details

### Files to Modify

1. **apps/web/src/app/(dashboard)/settings/page.tsx** (lines 194-215)
   - Remove localStorage API key storage
   - Replace with server-side credential API
   - Use `api/credentials.ts` hooks for storage/retrieval

2. **apps/cli/src/lib/git.ts** (lines 18, 27, 51, 55)
   - Use `execSync` with array arguments instead of string interpolation
   - Or quote/escape all interpolated shell variables
   - Audit all other shell command executions

3. **apps/api/src/routes/thread-queue.ts** (line 114)
   - Add non-empty validation for `DAEMON_SECRET` environment variable
   - Return 500 error with clear message if empty at startup

4. **apps/api/src/services/thread-status.ts** (line 299)
   - Add non-empty validation for `DAEMON_SECRET` at request time
   - Return 401 Unauthorized if token missing/empty

5. **apps/api/src/services/turn-processor.ts** (line 32)
   - Add non-empty validation for `DAEMON_SECRET` at request time
   - Return 401 Unauthorized if token missing/empty

### Implementation Patterns

**localStorage → Server API**:

```typescript
// Before (insecure)
localStorage.setItem("apiKey", key);
const key = localStorage.getItem("apiKey");

// After (secure)
await createCredential({ key, name }); // server endpoint
const credential = await getCredential(id); // server endpoint
```

**String interpolation → Array arguments**:

```typescript
// Before (vulnerable to injection)
execSync(`git clone ${url} ${dir}`);

// After (safe)
execSync("git", ["clone", url, dir]);
// Or with escaping:
execSync(`git clone ${shellEscape(url)} ${shellEscape(dir)}`);
```

**Empty daemon token validation**:

```typescript
// At startup
if (!process.env.DAEMON_SECRET || process.env.DAEMON_SECRET.trim() === "") {
  throw new Error("DAEMON_SECRET must be set and non-empty");
}

// At request time
const daemonToken = req.headers["x-daemon-token"];
if (!daemonToken || daemonToken.trim() === "") {
  return ctx.json({ error: "Unauthorized" }, 401);
}
```

## Related Issues

- Security audit findings: client-side security
- OWASP Top 10: CWE-79 (XSS), CWE-78 (Command Injection), CWE-287 (Auth Bypass)
- Credential security: prevent exposure via browser storage
- Infrastructure security: daemon token validation

## Testing Strategy

- Unit tests verify localStorage not used for API keys
- Integration tests verify server credential API works end-to-end
- CLI tests verify no shell injection possible
- Startup tests verify daemon token validation
- Request tests verify daemon token required on each request

## Notes

- Daemon token validation is deployment-time configuration responsibility
- Shell escaping library may already exist in project (check dependencies)
- Credential API may be new (check if endpoint exists)
- Consider disabling localStorage access at policy level if possible
