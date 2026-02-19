# E44-S03 Acceptance Criteria

- [x] `POST /api/auth/tokens/cli` issues a CLI token with 30-day TTL and correct scopes stored in `tokens` table
- [x] `DELETE /api/auth/tokens/:id` revokes the token (sets `revokedAt`); subsequent API calls with that token return 401
- [x] `POST /api/auth/tokens/:id/rotate` atomically revokes old token and issues new one — no window where neither token is valid
- [x] `GET /api/auth/tokens` returns all active tokens for the authenticated user
- [x] `fennec login` completes browser OAuth flow and stores CLI token (keychain preferred, `~/.fennec/credentials` fallback with 0600 permissions)
- [x] `fennec logout` revokes server-side token AND removes local token storage
- [x] `fennec token list` displays active tokens with scopes, expiry, and last-used date in a formatted table
- [x] CLI API client attaches `Authorization: Bearer <token>` to all requests (no session cookie dependency)
- [x] CLI auto-rotates token when expiry is within 24 hours; handles 401 with re-auth prompt
- [x] Manual test: login → run a CLI command → logout → CLI command fails with re-auth prompt

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
