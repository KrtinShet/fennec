# E44-S02 Acceptance Criteria

- [ ] RS256 key pair loading works from `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` env vars; startup fails with clear error if keys missing
- [ ] `issueSessionJWT()` returns a signed RS256 JWT with correct claims (`sub`, `wid`, `scope`, `exp`, `iss`)
- [ ] `verifyJWT()` validates signature and expiry; returns parsed `TokenPayload` or throws `TokenInvalidError`
- [ ] `authMiddleware` accepts both `Authorization: Bearer <jwt>` and session cookie — no regression for web users
- [ ] JWT verification path does not perform any DB lookup — O(1) cryptographic verification only
- [ ] `POST /api/auth/refresh` issues a new JWT from a valid refresh token stored in `tokens` table
- [ ] `X-JWT-Refresh` header included in responses when access token TTL < 50% remaining
- [ ] Next.js middleware adds `Authorization: Bearer` header to API proxy requests when JWT cookie present
- [ ] Feature flag `ENABLE_JWT_AUTH=false` allows session cookie auth to continue working during migration window
- [ ] All 275+ existing tests pass — no regression in web session auth or CLI auth
- [ ] Manual curl test: obtain JWT from `/api/auth/cli` callback, use it in `Authorization: Bearer` header on any protected route → 200 OK

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
