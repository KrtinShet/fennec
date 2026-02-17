# Epic E33 - CLI Auth & MCP Fixes

**Status**: Not Started
**Priority**: HIGH
**Sprint**: Sprint 17
**Dependencies**: None

## Overview

Fix CLI authentication flow and MCP configuration so the CLI can authenticate, validate sessions, and generate correct MCP configs. This is the gateway to Stage 2 dogfooding.

## Context

The CLI is currently unable to:

1. Properly validate sessions via the authenticated API
2. Read and write tokens to the correct configuration files
3. Generate MCP configs with correct API endpoint URLs
4. Handle session and transcript sync commands due to response parsing and request body mismatches

These fixes are **critical blockers** for CLI usability and dogfooding.

## Success Criteria

- [ ] `fennec auth login` saves token to the correct file and validates via API
- [ ] `fennec auth status` correctly validates session using authenticated API client
- [ ] MCP config generation reads token from correct file and uses correct API URL field
- [ ] `fennec session status` displays lock information correctly
- [ ] `fennec session push` successfully syncs transcript to API
- [ ] Future dates display correctly in relative time formatting (e.g., "in 2 hours")

## Stories

| Story                                                           | Title                    | Priority | Status      |
| --------------------------------------------------------------- | ------------------------ | -------- | ----------- |
| [E33-S01](./stories/E33-S01-fix-cli-auth-flow/README.md)        | Fix CLI Auth Flow        | HIGH     | Not Started |
| [E33-S02](./stories/E33-S02-fix-cli-session-commands/README.md) | Fix CLI Session Commands | HIGH     | Not Started |

## Technical Notes

- CLI authentication layer: `apps/cli/src/commands/auth.ts`, `apps/cli/src/lib/config.ts`
- MCP configuration: `apps/cli/src/lib/mcp-config.ts`
- Session management: `apps/cli/src/commands/session.ts`, `apps/cli/src/lib/format.ts`
- API contracts: `apps/api/src/routes/thread.ts`, Better Auth Bearer plugin

## Blockers

None currently identified.

## References

- CLI implementation: `apps/cli/src/`
- API routes: `apps/api/src/routes/`
- Better Auth config: `packages/auth/src/`
- Project README: `apps/cli/README.md`
