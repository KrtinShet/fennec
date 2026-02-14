# E06-S01: GitHub App Setup & Token Management

## Description

Create the GitHub App service that handles app initialization, JWT generation, and installation token management. Installation tokens are the primary authentication mechanism for Fennec to interact with user repositories -- they are scoped per-installation and expire after 1 hour, requiring a caching layer.

## Sprint

SPR-03 (Week 5 Day 1-3)

## Dependencies

None within this phase. E01 (Sandbox Package) from Phase 1 provides the sandbox where tokens are used.

## Deliverables

- `apps/api/src/services/github.ts` -- GitHub App initialization and installation token generation
- `packages/types/src/github.ts` -- GitHub-related TypeScript types
- Webhook signature verification utility
- Installation token caching with TTL

## Files Modified/Created

- `apps/api/src/services/github.ts`
- `packages/types/src/github.ts`
- `packages/types/src/index.ts` (re-export github types)
- `.env.example` (add GitHub App env vars)
