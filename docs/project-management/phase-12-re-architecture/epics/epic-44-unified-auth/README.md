# E44 - Unified Token-Based Auth

Replace the mixed session-cookie + daemon-token auth with a unified token-based system: short-lived JWT for user sessions, scoped API tokens for CLI/integrations, workspace-scoped permissions enforced at middleware level. All token types share a common schema with consistent issuance, validation, rotation, and revocation semantics.

## Priority

MEDIUM — Prerequisite for secure multi-tenant operation. Current auth has fragmented validation paths, static daemon tokens, and no workspace-scoped permissions. Blocks self-hosting.

## Dependencies

- E47 (Agent-Agnostic Protocol) — auth/observability hooks into the agent protocol layer
- E41 (Domain Service Split) — workspace-scoped permissions require clean domain boundaries

## Sprint Coverage

- Sprint 23

## Stories

| Story ID | Story                                                                                                | Sprint    | Planned Window  | Status      |
| -------- | ---------------------------------------------------------------------------------------------------- | --------- | --------------- | ----------- |
| E44-S01  | [Token Schema & Issuance](./stories/story-e44-s01-token-schema-issuance/README.md)                   | Sprint 23 | Week 46 Day 1-2 | Not Started |
| E44-S02  | [JWT Session Migration](./stories/story-e44-s02-jwt-session-migration/README.md)                     | Sprint 23 | Week 46 Day 2-3 | Not Started |
| E44-S03  | [CLI Token Management](./stories/story-e44-s03-cli-token-management/README.md)                       | Sprint 23 | Week 46 Day 3-4 | Not Started |
| E44-S04  | [Workspace Permission Middleware](./stories/story-e44-s04-workspace-permission-middleware/README.md) | Sprint 23 | Week 46 Day 4-5 | Not Started |
| E44-S05  | [Daemon Token Upgrade](./stories/story-e44-s05-daemon-token-upgrade/README.md)                       | Sprint 23 | Week 47 Day 1-2 | Not Started |
| E44-S06  | [Token Introspection Endpoint](./stories/story-e44-s06-token-introspection/README.md)                | Sprint 23 | Week 47 Day 2-3 | Not Started |
| E44-S07  | [Auth Audit Logging](./stories/story-e44-s07-auth-audit-logging/README.md)                           | Sprint 23 | Week 47 Day 3-4 | Not Started |

## Progress Snapshot

- [ ] E44-S01 Token Schema & Issuance
- [ ] E44-S02 JWT Session Migration
- [ ] E44-S03 CLI Token Management
- [ ] E44-S04 Workspace Permission Middleware
- [ ] E44-S05 Daemon Token Upgrade
- [ ] E44-S06 Token Introspection Endpoint
- [ ] E44-S07 Auth Audit Logging

## Story Folder

- [Story Index](./stories/README.md)
