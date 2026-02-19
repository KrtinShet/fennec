# E44-S03 Acceptance Criteria

- [ ] `POST /api/auth/tokens/cli` issues a CLI token with 30-day TTL and correct scopes stored in `tokens` table
- [ ] `DELETE /api/auth/tokens/:id` revokes the token (sets `revokedAt`); subsequent API calls with that token return 401
- [ ] `POST /api/auth/tokens/:id/rotate` atomically revokes old token and issues new one — no window where neither token is valid
- [ ] `GET /api/auth/tokens` returns all active tokens for the authenticated user
- [ ] `fennec login` completes browser OAuth flow and stores CLI token (keychain preferred, `~/.fennec/credentials` fallback with 0600 permissions)
- [ ] `fennec logout` revokes server-side token AND removes local token storage
- [ ] `fennec token list` displays active tokens with scopes, expiry, and last-used date in a formatted table
- [ ] CLI API client attaches `Authorization: Bearer <token>` to all requests (no session cookie dependency)
- [ ] CLI auto-rotates token when expiry is within 24 hours; handles 401 with re-auth prompt
- [ ] Manual test: login → run a CLI command → logout → CLI command fails with re-auth prompt

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
