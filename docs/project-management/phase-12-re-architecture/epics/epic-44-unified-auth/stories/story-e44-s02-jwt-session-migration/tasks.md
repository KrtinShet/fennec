# E44-S02 Task Breakdown

## T1. Configure RS256 key pair for JWT signing

- [ ] Generate RSA key pair: `openssl genrsa -out private.pem 2048 && openssl rsa -in private.pem -pubout -out public.pem` — document the process
- [ ] Add `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY` env vars to `.env.example`
- [ ] Create `packages/auth/src/keys.ts` with `getPrivateKey()` and `getPublicKey()` helpers that load from env vars and parse PEM
- [ ] Add key validation at startup: throw if `JWT_PRIVATE_KEY` is missing or cannot be parsed; log a clear error message

## T2. Implement JWT issuance in `packages/auth`

- [ ] Create `packages/auth/src/jwt.ts` with `issueSessionJWT(userId, workspaceId, scopes): string` using `jose` library (or `jsonwebtoken`): `{ alg: 'RS256', iss: 'fennec', sub: userId, wid: workspaceId, scope: scopes.join(' '), exp: now + 3600 }`
- [ ] Add `issueRefreshToken(userId, workspaceId): string` — opaque token stored in `tokens` table, 30-day TTL
- [ ] Add `verifyJWT(token): TokenPayload` — verify RS256 signature, check `iss`, check expiry
- [ ] Export from `packages/auth/src/index.ts`

## T3. Update login endpoints to return JWT

- [ ] Read `apps/api/src/routes/auth.ts` or wherever the CLI login callback lives (`apps/api/src/routes/cli-auth.ts`) — understand current response format
- [ ] Update `GET /api/auth/cli` callback: after session creation, issue a session JWT and include it in the redirect query param `?jwt=<signed_jwt>&refresh=<refresh_token>&userId=<id>`
- [ ] For web login (Better Auth handles this): configure Better Auth to issue our JWT instead of opaque session token — investigate Better Auth JWT plugin options in `packages/auth/src/index.ts`

## T4. Refactor `authMiddleware` to validate JWT

- [ ] Update `apps/api/src/middleware/auth.ts`: in addition to `auth.api.getSession()`, attempt JWT verification if `Authorization: Bearer <jwt>` header present
- [ ] If JWT is valid: set `c.set('userId', payload.sub)`, `c.set('scopes', payload.scope.split(' '))`, `c.set('session', null)` — no DB lookup needed
- [ ] If no JWT: fall back to session cookie validation via `auth.api.getSession()` (backward compatibility)
- [ ] Add `c.set('tokenType', 'jwt' | 'session')` for downstream debugging
- [ ] Update `AuthEnv` type in `auth.ts` to include `scopes: string[]` and `tokenType: string`

## T5. Implement JWT refresh logic

- [ ] Add `POST /api/auth/refresh` route (public — no auth required): accepts `{ refreshToken }` in body, validates refresh token from `tokens` table, issues new JWT (15-min TTL), returns `{ jwt, expiresAt }`
- [ ] On each authenticated request: if JWT TTL < 50% remaining, include `X-JWT-Refresh` response header with a new short-lived JWT — clients should cache the refreshed token
- [ ] Add auto-refresh in the frontend auth client: if `X-JWT-Refresh` header present in response, update stored JWT

## T6. Update Next.js middleware for JWT forwarding

- [ ] Read `apps/web/src/middleware.ts` — understand current cookie-based auth check
- [ ] Update `apps/web/src/middleware.ts`: if `better-auth.session_token` cookie is present, forward it; if JWT cookie (`fennec-jwt`) is present, add `Authorization: Bearer <jwt>` header to proxied API requests
- [ ] Update `apps/web/src/lib/websocket.ts`: read JWT from cookie/storage and pass as `?token=` param

## T7. Maintain backward compatibility during migration

- [ ] Add feature flag `ENABLE_JWT_AUTH` env var (default: false during migration, true for new installs)
- [ ] When flag is false: JWT auth is accepted but session cookie auth continues to work — no forced migration
- [ ] When flag is true: session cookie auth only works if JWT is also present (migration window over)
- [ ] Document migration playbook in a comment block at the top of `apps/api/src/middleware/auth.ts`

---

Total Estimate: 2 days
