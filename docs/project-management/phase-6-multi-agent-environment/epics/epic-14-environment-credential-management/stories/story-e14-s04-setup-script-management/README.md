# E14-S04: Setup Script Management

## Description

Allow users to define custom setup scripts (fennec-setup.sh) per repository that execute during sandbox one-time initialization. Scripts handle repo-specific setup like installing dependencies, configuring tools, or setting up databases. Script output is logged as system messages in the thread.

## Sprint

SPR-07 (Week 14 Day 2-3)

## Dependencies

E14-S01 (environment settings pattern), E01 (sandbox execution).

## Deliverables

- Setup script editor in environment settings
- Script storage and retrieval via API
- Script execution during sandbox setup with timeout
- Script output logging as system messages

## Files Modified/Created

- `apps/web/src/components/settings/setup-script-settings.tsx`
- `apps/api/src/routes/environment.ts` (add setup script endpoints)
- `packages/sandbox/src/setup.ts` (execute setup script)
