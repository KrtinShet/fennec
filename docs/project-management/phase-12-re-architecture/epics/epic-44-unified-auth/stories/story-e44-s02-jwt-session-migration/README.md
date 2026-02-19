# E44-S02 - JWT Session Migration

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 46 Day 2-3
- Status: Not Started

## Goal

Replace Better Auth session cookies with signed JWTs for web sessions. The JWT contains userId, workspaceId, and scopes as claims. Sessions are stateless on the server side — validation requires only the signing key, not a DB lookup.

## Tasks

- [ ] Configure JWT signing with RS256 key pair (private key signs, public key verifies)
- [ ] Implement `issueSessionJWT(userId, workspaceId, scopes)` returning a signed JWT
- [ ] Update login flow to return JWT in `Authorization` header + `httpOnly` cookie fallback
- [ ] Update `authMiddleware` in `apps/api/src/middleware/` to validate JWT instead of session cookie
- [ ] Add JWT refresh logic: issue new token when remaining TTL < 50% of original
- [ ] Update Next.js middleware to forward JWT from cookie to API requests
- [ ] Maintain backward compatibility: accept both session cookies and JWTs during migration window

## Acceptance Criteria

- Web login returns a signed JWT with userId, workspaceId, and scopes claims
- `authMiddleware` validates JWT signature and expiry without DB lookup for every request
- Refresh tokens extend session without requiring re-login
- Backward compatibility: old session cookies still work during migration (feature flag controlled)
- JWT signing keys are loaded from environment variables, not hardcoded
