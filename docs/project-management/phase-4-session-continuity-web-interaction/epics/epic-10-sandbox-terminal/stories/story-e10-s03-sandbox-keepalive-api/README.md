# E10-S03: Sandbox Keepalive & API

## Description

Create API endpoints for sandbox keepalive and environment variable retrieval. The keepalive endpoint extends sandbox timeout while the terminal is active, and the env endpoint provides environment variables for PTY sessions.

## Sprint

SPR-05 (Week 9 Day 5)

## Dependencies

- E10-S01 (Sandbox Channel & PTY Proxy) -- keepalive integration
- E01 (Sandbox Package) -- sandbox provider SDK

## Deliverables

- POST /api/sandbox/:id/keepalive endpoint
- GET /api/sandbox/:id/env endpoint
- Terminal activity wired to keepalive (debounced)

## Files Modified/Created

- `apps/api/src/routes/sandbox.ts`
