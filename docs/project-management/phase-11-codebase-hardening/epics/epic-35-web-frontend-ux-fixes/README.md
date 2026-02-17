# E35 - Web Frontend UX Fixes

**Status**: In Progress
**Priority**: MEDIUM
**Sprint**: Sprint 18
**Phase**: 11 (Codebase Hardening)

## Description

Fix WebSocket connection overhead, workspace context usage, API wiring, and UI issues in the Next.js frontend. This epic addresses critical UX and performance problems that emerged during testing and audit.

## Goals

1. Consolidate triple WebSocket connections into a single shared connection per user
2. Replace all `workspaces[0]` anti-pattern with proper workspace context
3. Fix API endpoint paths and mutation parameter issues
4. Fix navigation, performance, and hardcoded data issues

## Dependencies

None. Can run parallel with E34 (CLI Auth Flow Improvements).

## Stories

| Story                                                                                                                                                     | Title                       | Weeks   | Status      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ------- | ----------- |
| [E35-S01](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/stories/e35-s01-fix-websocket-connections/README.md)   | Fix WebSocket Connections   | 35 D1-2 | In Progress |
| [E35-S02](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/stories/e35-s02-fix-workspace-context-usage/README.md) | Fix Workspace Context Usage | 35 D3-4 | In Progress |
| [E35-S03](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/stories/e35-s03-fix-api-wiring/README.md)              | Fix API Wiring              | 36 D1-3 | In Progress |
| [E35-S04](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/stories/e35-s04-fix-ui-issues/README.md)               | Fix UI Issues               | 36 D3-5 | In Progress |

## Acceptance Criteria

- [ ] Only 1 user-level WebSocket connection exists at any time
- [ ] All real-time features (notifications, task streaming, events) work through shared connection
- [ ] No code references `workspaces[0]` anti-pattern
- [ ] All workspace references use `useWorkspace()` context
- [ ] Task creation sends all parameters (model, agentHarness)
- [ ] Flow save persists to API
- [ ] All API calls use correct paths with `/api/` prefix
- [ ] Sidebar navigation is client-side (no full page reloads)
- [ ] No artificial delays in action cards
- [ ] Sprint names come from API, not hardcoded
- [ ] Dead fetcher file removed

## Technical Scope

### WebSocket Consolidation

- Audit: `contexts/notification-context.tsx:76`, `hooks/use-live-task-stream.ts:80`, `hooks/use-realtime-events.ts:37`
- Consolidate to single shared WebSocketProvider
- Refactor all hooks to use shared connection

### Workspace Context Fixes

- Fix 10 locations using `workspaces[0]` pattern
- Use `useWorkspace().currentWorkspace` instead
- Fix `workspace-context.tsx` createWorkspace API call

### API Wiring Fixes

- useCreateTask: add `model` and `agentHarness` parameters
- useCreateFlow: wire up mutation instead of navigation
- task-detail-sheet: fix API paths with `/api/` prefix
- link-project-dialog: add `/api/` prefix

### UI Issues

- Sidebar: replace `<a href>` with Next.js `<Link href>`
- Remove artificial delays from action cards
- Fetch sprint names from API
- Remove dead `lib/fetcher.ts`

## Notes

- This epic runs in parallel with E34
- Focus on each story sequentially within the epic
- All changes must maintain backward compatibility
- Verify multi-workspace switching after workspace context fixes
