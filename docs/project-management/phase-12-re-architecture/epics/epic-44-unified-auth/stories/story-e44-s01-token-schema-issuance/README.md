# E44-S01 - Token Schema & Issuance

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 1-2
- Status: Done

## Goal

Define the unified token type system — user session, CLI, daemon, webhook — with scopes, expiry, and issuance logic in `packages/auth`. All token types share a common schema stored in a `tokens` table with type-specific scope constraints.

## Tasks

- [x]Design token schema: `id`, `type` (session|cli|daemon|webhook), `userId`, `workspaceId`, `scopes[]`, `expiresAt`, `revokedAt`, `createdAt`
- [x]Add `tokens` table to Drizzle schema in `packages/db/src/schema/`
- [x]Define `TokenType` and `TokenScope` enums in `packages/types/`
- [x]Implement `issueToken(type, userId, workspaceId, scopes, ttl)` in `packages/auth/`
- [x]Implement `validateToken(token)` that checks expiry, revocation, and scope
- [x]Add token hashing (store hash, not raw token) for security
- [x]Write unit tests for issuance and validation logic

## Acceptance Criteria

- Token schema supports all four token types with configurable scopes
- Tokens are stored as hashed values; raw tokens are only returned at issuance time
- `issueToken` returns a signed token string; `validateToken` resolves to token metadata or throws
- All token types have configurable TTL with sensible defaults (session: 1h, CLI: 30d, daemon: 5m, webhook: 90d)
- Unit tests cover issuance, validation, expiry, and revocation paths

## Verification Snapshot

- **Date**: 2026-02-19
- **Tests**: 8/8 pass (`pnpm --filter @fennec/auth test`)
- **Typecheck**: passes (`pnpm --filter @fennec/auth typecheck`)
- **Files created**:
  - `packages/db/src/schema/tokens.ts` — tokens table + tokenTypeEnum
  - `packages/types/src/token.types.ts` — TokenType, TokenScope, TokenPayload, IssuedToken, TokenMetadata
  - `packages/auth/src/token-service.ts` — issueToken, validateToken, revokeToken
  - `packages/auth/src/errors.ts` — TokenInvalidError, TokenExpiredError, TokenRevokedError
  - `packages/auth/src/__tests__/token-service.test.ts` — 8 unit tests
- **Docs updated**: `docs/system-design/auth-flow.md` with auth inventory + unified token schema
