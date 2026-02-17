# Story E37-S02 - Fix Package Issues

**Status**: Not Started
**Epic**: E37 - Types & Dead Code Cleanup
**Sprint**: Sprint 19
**Week**: 38
**Days**: Day 1-2

## Goal

Fix package-level issues that cause type errors, test failures, or incomplete implementations. Address missing dependencies, stub implementations, incorrect tracking patterns, and dedup logic bugs.

## Background

During the Phase 11 codebase audit, several package-level issues were identified:

1. **`@fennec/utils` vitest failures** — vitest not in devDependencies, tests cannot run
2. **MCP search-knowledge stub** — Returns empty results instead of meaningful error or implementation
3. **ClaudeAdapter temp file tracking** — Uses shared array instead of per-invocation tracking
4. **Daemon event dedup key** — Missing threadChatId, causing dedup failures
5. **Test/lint configuration gaps** — Missing vitest config files

This story resolves these issues, enabling full test coverage and reliable CI/CD.

## Tasks

See [tasks.md](./tasks.md) for detailed task breakdown.

**Summary:**

1. Fix @fennec/utils vitest setup
2. Implement or properly stub MCP search-knowledge
3. Fix ClaudeAdapter temp file tracking
4. Fix dedup key to include threadChatId
5. Run all tests to verify no regressions

## Acceptance Criteria

See [acceptance.md](./acceptance.md)

## Related Files

- `packages/utils/package.json` — Dependencies
- `packages/utils/vitest.config.ts` — Test config (create if missing)
- `packages/mcp-server/src/tools/search-knowledge.ts` — MCP search tool
- `packages/daemon/src/adapters/claude.ts:21` — Temp file tracking
- `apps/api/src/services/daemon-event.ts:39-48` — Dedup key logic

## Owner

TBD

## Notes

- Coordinate with E36 if schema changes affect these services
- Each fix should be isolated and tested independently
- Verify no breaking changes to existing functionality
