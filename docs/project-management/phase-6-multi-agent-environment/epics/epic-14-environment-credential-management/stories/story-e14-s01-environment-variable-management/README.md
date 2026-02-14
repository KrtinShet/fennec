# E14-S01: Environment Variable Management

## Description

Build the full stack for managing per-repository environment variables: API routes for CRUD operations, encrypted storage using AES-256-GCM, TanStack Query hooks for the frontend, and a settings UI page. Environment variables are injected into sandboxes at boot time.

## Sprint

SPR-07 (Week 13 Day 1-3)

## Dependencies

E01 (Sandbox package for injection), E03 (API services).

## Deliverables

- API routes for env var CRUD
- Encrypted storage service
- AES-256-GCM encryption utility
- Frontend hooks and settings page

## Files Modified/Created

- `apps/api/src/routes/environment.ts`
- `apps/api/src/services/environment.ts`
- `packages/utils/src/encryption.ts`
- `apps/web/src/api/environment.ts`
- `apps/web/src/components/settings/environment-settings.tsx`
