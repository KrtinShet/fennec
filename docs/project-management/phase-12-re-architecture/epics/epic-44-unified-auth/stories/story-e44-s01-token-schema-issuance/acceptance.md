# E44-S01 Acceptance Criteria

- [ ] Auth mechanism inventory document exists covering all 4 current mechanisms (session cookie, bearer token, X-Daemon-Token, CLI token) with their files, validation methods, and gaps
- [ ] JWT payload schema documented with all required claims (`sub`, `iss`, `aud`, `iat`, `exp`, `jti`, `scope`, `wid`, `typ`)
- [ ] Scope taxonomy covers all 14+ scope strings and maps each to token types that can receive it
- [ ] `packages/db/src/schema/tokens.ts` exists with all columns and indexes, exported from schema index
- [ ] `pnpm db:push` completes without errors — `tokens` table and `token_type` enum visible in Drizzle Studio
- [ ] `packages/types/src/token.types.ts` exports `TokenType`, `TokenScope`, `TokenPayload`, `IssuedToken`, `TokenMetadata`
- [ ] `issueToken()` returns a raw token string + signed JWT; raw token is never stored in DB (only its SHA-256 hash)
- [ ] `validateToken()` performs lookup by hash, checks expiry and revocation — no JWT decode required for validation
- [ ] `revokeToken()` sets `revokedAt`; subsequent `validateToken` throws `TokenRevokedError`
- [ ] All 6+ unit tests pass: issue, validate, expire, revoke, type defaults
- [ ] `pnpm typecheck` passes with zero errors across all packages
- [ ] `docs/system-design/auth-flow.md` updated with "Unified Token Schema" section

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
