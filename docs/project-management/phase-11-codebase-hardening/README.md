# Phase 11 - Codebase Hardening & Self-Hosting Readiness

> Fix all bugs found in the comprehensive audit, harden the codebase, and prepare Fennec to develop itself.
> Reference: [Audit Report](../../AUDIT-REPORT.md)

## Status: In Progress

## Goal

Resolve all 160+ issues discovered during the full codebase audit. Organized into 7 epics matching the audit batches, ordered by impact on the core execution loop. After this phase, Fennec's CLI and MCP server will be functional enough to dogfood — using Fennec to develop Fennec.

## Success Criteria

- [x] Execution pipeline works end-to-end: message → queue → sandbox → daemon → agent → streaming → response
- [x] All authorization checks enforce workspace/project scoping
- [x] CLI can authenticate, create threads, push sessions, and manage tasks
- [x] All Critical and High severity issues resolved (60 issues)
- [x] No regressions — 217+ tests still passing
- [ ] Build, typecheck, lint all pass cleanly

## Epics

| ID  | Epic                                                                           | Priority | Sprint | Issues |
| --- | ------------------------------------------------------------------------------ | -------- | ------ | ------ |
| E31 | [Execution Pipeline Fixes](./epics/epic-31-execution-pipeline-fixes/README.md) | HIGH     | SPR-17 | 14     |
| E32 | [Security & Authorization](./epics/epic-32-security-authorization/README.md)   | HIGH     | SPR-17 | 8      |
| E33 | [CLI Auth & MCP Fixes](./epics/epic-33-cli-auth-mcp-fixes/README.md)           | HIGH     | SPR-17 | 5      |
| E34 | [API Server Correctness](./epics/epic-34-api-server-correctness/README.md)     | MEDIUM   | SPR-18 | 10     |
| E35 | [Web Frontend UX Fixes](./epics/epic-35-web-frontend-ux-fixes/README.md)       | MEDIUM   | SPR-18 | 10     |
| E36 | [DB Schema & Package Infra](./epics/epic-36-db-schema-package-infra/README.md) | MEDIUM   | SPR-19 | 13     |
| E37 | [Types & Dead Code Cleanup](./epics/epic-37-types-dead-code-cleanup/README.md) | LOW      | SPR-19 | 14     |

## Sprint Coverage

| Sprint | Focus         | Epics         | Goal                                                           |
| ------ | ------------- | ------------- | -------------------------------------------------------------- |
| SPR-17 | Critical Path | E31, E32, E33 | Unblock execution pipeline, close security holes, fix CLI auth |
| SPR-18 | Correctness   | E34, E35      | Fix API bugs and frontend wiring                               |
| SPR-19 | Robustness    | E36, E37      | Fix schema issues, complete types, remove dead code            |

## Dependency Graph

```
E31 (Pipeline) ──┐
E32 (Security) ──┼── SPR-17 (Critical Path) ──> E34 (API) ──┐
E33 (CLI Auth) ──┘                                           ├── SPR-18 ──> E36 (Schema) ──┐
                                                E35 (Web) ──┘               E37 (Cleanup) ──┘── SPR-19
```

E31 must complete before E34 (pipeline fixes affect API services).
E33 must complete before Stage 2 dogfooding begins.
E34-E37 can be parallelized within their sprints.

## Parallel Execution Strategy

This phase is designed for agent team parallelization:

**SPR-17 (3 parallel tracks):**

- Track A: E31 — Pipeline fixes (api services + daemon + sandbox packages)
- Track B: E32 — Security fixes (api routes + services)
- Track C: E33 — CLI fixes (apps/cli)

**SPR-18 (2 parallel tracks):**

- Track D: E34 — API fixes (apps/api)
- Track E: E35 — Web fixes (apps/web)

**SPR-19 (2 parallel tracks):**

- Track F: E36 — Schema/packages (packages/\*)
- Track G: E37 — Types + cleanup (packages/types + dead code across all)
