# E44-S01 - Token Schema & Issuance

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 1-2
- Status: Not Started

## Goal

Define the unified token type system — user session, CLI, daemon, webhook — with scopes, expiry, and issuance logic in `packages/auth`. All token types share a common schema stored in a `tokens` table with type-specific scope constraints.

## Tasks

- [ ] Design token schema: `id`, `type` (session|cli|daemon|webhook), `userId`, `workspaceId`, `scopes[]`, `expiresAt`, `revokedAt`, `createdAt`
- [ ] Add `tokens` table to Drizzle schema in `packages/db/src/schema/`
- [ ] Define `TokenType` and `TokenScope` enums in `packages/types/`
- [ ] Implement `issueToken(type, userId, workspaceId, scopes, ttl)` in `packages/auth/`
- [ ] Implement `validateToken(token)` that checks expiry, revocation, and scope
- [ ] Add token hashing (store hash, not raw token) for security
- [ ] Write unit tests for issuance and validation logic

## Acceptance Criteria

- Token schema supports all four token types with configurable scopes
- Tokens are stored as hashed values; raw tokens are only returned at issuance time
- `issueToken` returns a signed token string; `validateToken` resolves to token metadata or throws
- All token types have configurable TTL with sensible defaults (session: 1h, CLI: 30d, daemon: 5m, webhook: 90d)
- Unit tests cover issuance, validation, expiry, and revocation paths
