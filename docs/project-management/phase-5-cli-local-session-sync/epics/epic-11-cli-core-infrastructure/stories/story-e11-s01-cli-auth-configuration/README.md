# E11-S01: CLI Auth & Configuration

## Description

Implement CLI authentication supporting both browser OAuth flow (for interactive use) and direct API key input (for CI/headless environments). Create the configuration management system that persists auth state and settings at `~/.fennec/config.json`.

## Sprint

SPR-05 (Week 9 Day 1-2)

## Dependencies

None within this epic.

## Deliverables

- `apps/cli/src/commands/auth.ts` with login, status subcommands
- `apps/cli/src/lib/config.ts` for config file management
- `apps/cli/src/lib/client.ts` for authenticated API client
- Browser OAuth callback flow with local HTTP server

## Files Modified/Created

- `apps/cli/package.json`
- `apps/cli/tsconfig.json`
- `apps/cli/src/index.ts`
- `apps/cli/src/commands/auth.ts`
- `apps/cli/src/lib/config.ts`
- `apps/cli/src/lib/client.ts`
