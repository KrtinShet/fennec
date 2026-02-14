# E14-S02: Agent Credential Management

## Description

Build the credential management system for storing encrypted API keys and OAuth tokens per agent provider. Credentials are injected into sandbox environments during setup by writing to agent-specific config directories. Includes credential validation (testing API keys before saving).

## Sprint

SPR-07 (Week 13 Day 3-5)

## Dependencies

E14-S01 (encryption utility), E13-S01 (agent types).

## Deliverables

- Credential management API
- Credential settings UI per agent provider
- Credential injection into sandbox setup
- Credential validation

## Files Modified/Created

- `apps/api/src/routes/credentials.ts`
- `apps/api/src/services/credentials.ts`
- `apps/web/src/components/settings/credential-settings.tsx`
- `packages/sandbox/src/setup.ts` (credential injection)
