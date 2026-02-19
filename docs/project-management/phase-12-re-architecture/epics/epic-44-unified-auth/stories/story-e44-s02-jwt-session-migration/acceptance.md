# E44-S02 Acceptance Criteria

- [x] RS256 key pair loading works from `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` env vars; startup fails with clear error if keys missing
- [x] `issueSessionJWT()` returns a signed RS256 JWT with correct claims (`sub`, `wid`, `scope`, `exp`, `iss`)
- [x] `verifyJWT()` validates signature and expiry; returns parsed `TokenPayload` or throws `TokenInvalidError`
- [x] `authMiddleware` accepts both `Authorization: Bearer <jwt>` and session cookie — no regression for web users
- [x] JWT verification path does not perform any DB lookup — O(1) cryptographic verification only
- [x] `POST /api/auth/refresh` issues a new JWT from a valid refresh token stored in `tokens` table
- [x] `X-JWT-Refresh` header included in responses when access token TTL < 50% remaining
- [x] Next.js middleware adds `Authorization: Bearer` header to API proxy requests when JWT cookie present
- [x] Feature flag `ENABLE_JWT_AUTH=false` allows session cookie auth to continue working during migration window
- [x] All 275+ existing tests pass — no regression in web session auth or CLI auth
- [x] Manual curl test: obtain JWT from `/api/auth/cli` callback, use it in `Authorization: Bearer` header on any protected route → 200 OK

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
