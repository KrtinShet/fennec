# E44-S03 Task Breakdown

## T1. Implement CLI token issuance API endpoint

- [ ] Read `apps/api/src/routes/cli-auth.ts` — understand the existing browser-based login flow (local HTTP server, callback URL, session token return)
- [ ] Add `POST /api/auth/tokens/cli` route in `apps/api/src/routes/cli-auth.ts`: verify user session or JWT in request, call `issueToken(db, { userId, workspaceId, type: 'cli', scopes: [...], ttlSeconds: 30*24*3600 })` from E44-S01, return `{ token, expiresAt, scopes }`
- [ ] Add `DELETE /api/auth/tokens/:id` route: verify caller owns the token (userId matches), set `revokedAt = now`
- [ ] Add `POST /api/auth/tokens/:id/rotate` route: issue new CLI token with same scopes, revoke old token atomically in a DB transaction
- [ ] Add `GET /api/auth/tokens` route: list active (non-revoked, non-expired) tokens for authenticated user with fields: `id`, `type`, `scopes`, `expiresAt`, `lastUsedAt`, `createdAt`

## T2. Update `fennec login` command

- [ ] Read `apps/cli/src/commands/auth.ts` — find the login command implementation
- [ ] Update `fennec login` flow: after browser OAuth callback returns session token, call `POST /api/auth/tokens/cli` to exchange for a long-lived CLI token
- [ ] Update the CLI config storage: write `{ token, userId, expiresAt }` to `~/.fennec/config.json` (replace opaque session token with CLI token)
- [ ] Attempt OS keychain storage first: use `keytar` package (macOS Keychain, Linux Secret Service, Windows Credential Manager) — store under service `fennec-cli`, account = `token`
- [ ] Fallback: write to `~/.fennec/credentials` with permissions `chmod 0600`
- [ ] Print a success message: `Logged in as <email>. Token stored securely. Expires <date>.`

## T3. Implement `fennec logout` command

- [ ] Add `fennec logout` command in `apps/cli/src/commands/auth.ts`: read stored token, call `DELETE /api/auth/tokens/:id` to revoke server-side, then delete `~/.fennec/config.json` entry and keychain entry
- [ ] Handle case where token is already revoked (server returns 404 or 410) — still clean up local storage
- [ ] Print confirmation: `Logged out. Token revoked.`

## T4. Implement `fennec token list` command

- [ ] Add `fennec token list` command: call `GET /api/auth/tokens`, render output as a table using Ink (`apps/cli/src/components/Table.tsx` or similar)
- [ ] Columns: ID (truncated), Type, Scopes, Expires, Last Used
- [ ] Mark current session's token with `*` indicator

## T5. Add automatic token refresh in CLI API client

- [ ] Read `apps/cli/src/lib/api.ts` or equivalent — find where CLI attaches auth headers to API requests
- [ ] Before each CLI API call: check token expiry from config; if expired or expiring within 24 hours, call `POST /api/auth/tokens/:id/rotate` to rotate
- [ ] On 401 response: attempt rotation once; if rotation fails, print `Session expired. Run 'fennec login' to re-authenticate.` and exit

## T6. Update CLI API client to use token in Authorization header

- [ ] Replace any session cookie forwarding in CLI API client with `Authorization: Bearer <token>` header
- [ ] Read `apps/cli/src/lib/api.ts` — add `Authorization: Bearer ${config.token}` to all request headers
- [ ] Test: `fennec workspace list` works with new CLI token auth

---

Total Estimate: 1 day
