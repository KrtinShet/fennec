# E44-S01 Task Breakdown

## T1. Audit current auth mechanisms

- [x]Read `apps/api/src/middleware/auth.ts` — document how session is verified via `auth.api.getSession()`, what `userId` and `session` variables are set on context
- [x]Read `apps/api/src/routes/daemon-event.ts` — document the `X-Daemon-Token` timing-safe comparison, what `DAEMON_SECRET` env var is used for
- [x]Read `apps/api/src/lib/realtime.ts` — document how WebSocket connections validate `?token=<session_token>` via Better Auth bearer plugin
- [x]Read `apps/cli/src/commands/auth.ts` or `apps/cli/src/lib/config.ts` — document where CLI stores its session token and how it attaches it to API requests
- [x]Read `packages/auth/src/index.ts` — document the `bearer()` plugin config, session duration settings (60 days), and `trustedOrigins`
- [x]Produce an auth mechanism inventory table: mechanism, files, token format, validation method, revocation support (yes/no), scope support (yes/no)

## T2. Design JWT token schema

- [x]Define JWT payload structure: `{ sub: userId, iss: 'fennec', aud: audience, iat, exp, jti: tokenId, scope: string[], wid: workspaceId, typ: 'session'|'cli'|'daemon'|'webhook' }`
- [x]Define scope taxonomy: `user:read`, `user:write`, `workspace:read`, `workspace:write`, `workspace:admin`, `project:read`, `project:write`, `thread:read`, `thread:write`, `daemon:write`, `daemon:execute`, `cli:read`, `cli:write`, `cli:execute`, `admin:*`
- [x]Define default scope sets per token type: session (user:read + user:write + workspace:read), CLI (cli:read + cli:write + cli:execute), daemon (daemon:write + daemon:execute), webhook (thread:read)
- [x]Define TTL per token type: session (1 hour access + 30-day refresh), CLI (30-day access, no refresh), daemon (5-minute access, provisioned per execution), webhook (90-day)
- [x]Document JWT schema in `docs/system-design/auth-flow.md` — add "Unified Token Schema" section

## T3. Add `tokens` table to Drizzle schema

- [x]Create `packages/db/src/schema/tokens.ts` with columns: `id` (uuid pk), `userId` (fk → user), `workspaceId` (fk → workspace, nullable — null for super-admin tokens), `type` (tokenTypeEnum: session|cli|daemon|webhook), `hash` (text — SHA-256 hash of raw token for comparison), `scopes` (text array), `expiresAt` (timestamp), `revokedAt` (timestamp, nullable), `lastUsedAt` (timestamp, nullable), `createdAt`
- [x]Add indexes: `tokens_user_id_idx`, `tokens_hash_idx` (unique — hash is the lookup key), `tokens_workspace_id_idx`
- [x]Add `tokenTypeEnum` to `packages/db/src/schema/enums.ts`
- [x]Export `tokens` table and `tokenTypeEnum` from `packages/db/src/schema/index.ts`
- [x]Run `pnpm db:push` and verify table created in Drizzle Studio

## T4. Define shared TypeScript types

- [x]Create `packages/types/src/token.types.ts` with interfaces: `TokenType`, `TokenScope`, `TokenPayload` (JWT claims), `IssuedToken` (raw token string + metadata), `TokenMetadata` (DB record shape)
- [x]Export from `packages/types/src/index.ts`
- [x]Run `pnpm typecheck` — verify zero errors

## T5. Implement `issueToken()` in `packages/auth`

- [x]Create `packages/auth/src/token-service.ts` with function `issueToken(db, params: { userId, workspaceId, type, scopes, ttlSeconds })`: generate a cryptographically random 32-byte token string, hash with SHA-256, insert record into `tokens` table, sign JWT with HS256 using `BETTER_AUTH_SECRET`, return `{ token: rawToken, jwt: signedJwt, expiresAt }`
- [x]Implement `validateToken(db, rawToken)`: hash raw token, lookup by hash in `tokens` table, verify `expiresAt > now`, verify `revokedAt` is null, return token metadata or throw `TokenInvalidError`
- [x]Implement `revokeToken(db, tokenId)`: set `revokedAt = now` on the token record
- [x]Add `packages/auth/src/errors.ts` with `TokenInvalidError`, `TokenExpiredError`, `TokenRevokedError` classes
- [x]Export all from `packages/auth/src/index.ts`

## T6. Write unit tests

- [x]Create `packages/auth/src/__tests__/token-service.test.ts` with Vitest tests:
  - `issueToken` creates DB record with hashed token and correct scopes
  - `validateToken` returns metadata for valid token
  - `validateToken` throws `TokenExpiredError` for expired token (manipulate `expiresAt`)
  - `validateToken` throws `TokenRevokedError` for revoked token
  - `revokeToken` sets `revokedAt` and subsequent `validateToken` throws `TokenRevokedError`
  - Token type defaults are applied when scopes not specified
- [x]Run `pnpm --filter @fennec/auth test` — all tests pass

---

Total Estimate: 1 day
