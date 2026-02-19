# E44-S06 - Token Introspection Endpoint

## Overview

- Epic: [E44 - Unified Token-Based Auth](../../README.md)
- Sprint: Sprint 23
- Planned window: Week 47 Day 2-3
- Status: Not Started

## Goal

Implement `GET /api/auth/introspect` for token validation by internal services and external integrations. The endpoint accepts a token and returns its metadata (type, scopes, userId, workspaceId, expiry) without requiring each service to implement its own validation logic.

## Tasks

- [ ] Implement `GET /api/auth/introspect` route accepting token via `Authorization` header or `token` query param
- [ ] Return standardized introspection response: `{ active, type, userId, workspaceId, scopes, expiresAt, issuedAt }`
- [ ] Return `{ active: false }` for expired, revoked, or invalid tokens (no error details for security)
- [ ] Add rate limiting: 100 req/min per calling IP to prevent token enumeration
- [ ] Cache introspection results for 30 seconds to reduce DB load on repeated validation
- [ ] Add OpenAPI/Swagger documentation for the introspection endpoint

## Acceptance Criteria

- `GET /api/auth/introspect` returns token metadata for valid tokens
- Inactive tokens return `{ active: false }` with no additional information (prevents information leakage)
- Rate limiting prevents brute-force token enumeration (429 after 100 req/min)
- Response includes all fields needed for downstream authorization decisions
- Endpoint is documented with request/response examples in OpenAPI format
