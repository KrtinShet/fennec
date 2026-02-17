# E35-S04 - Fix UI Issues

**Status**: In Progress
**Priority**: MEDIUM
**Week**: 36 (Days 3-5)
**Epic**: [E35 - Web Frontend UX Fixes](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/README.md)

## Goal

Fix navigation, performance, and hardcoded data issues in the Next.js frontend to improve user experience and maintainability.

## Problem Statement

Several UI/performance issues exist across the frontend:

1. **Sidebar Navigation Uses Full-Page Reloads**: `apps/web/src/components/sidebar/sidebar.tsx:97` and `mobile-sidebar.tsx:88,134` use `<a href>` instead of Next.js `<Link>`, causing full page reloads instead of client-side navigation.

2. **Artificial Delays in Action Cards**: `sprint-action-card.tsx:45` and `task-action-card.tsx:74` have `setTimeout` delays before API calls, slowing down the UI without good reason.

3. **Hardcoded Sprint Names**: `task-proposal-card.tsx:444-449` hardcodes sprint names instead of fetching them from the API, breaking when sprints change.

4. **Dead Fetcher File**: `apps/web/src/lib/fetcher.ts` duplicates functionality in `lib/client.ts` and is no longer used, cluttering the codebase.

**Impacts**:

- Sidebar navigation feels slow and sluggish (full page reloads)
- Action cards have artificial UI delays (poor UX)
- Sprint names can't be changed without code updates
- Dead code increases maintenance burden and causes confusion

## Solution

1. Replace `<a href>` with Next.js `<Link href>` for client-side navigation
2. Remove artificial setTimeout delays from action cards
3. Fetch sprint names from API instead of hardcoding
4. Delete dead `fetcher.ts` file

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- Sidebar components:
  - `apps/web/src/components/sidebar/sidebar.tsx`
  - `apps/web/src/components/sidebar/mobile-sidebar.tsx`
- Action cards:
  - `apps/web/src/components/chat/sprint-action-card.tsx`
  - `apps/web/src/components/chat/task-action-card.tsx`
- Task proposal card: `apps/web/src/components/chat/task-proposal-card.tsx`
- Dead fetcher: `apps/web/src/lib/fetcher.ts`
- Client utils: `apps/web/src/lib/client.ts`

## Risks & Mitigations

| Risk                                       | Mitigation                                                     |
| ------------------------------------------ | -------------------------------------------------------------- |
| Link navigation breaks some routes         | Test all sidebar routes after migration                        |
| Removing delays breaks timing dependencies | Check if delays are relied upon elsewhere; verify timing works |
| Hardcoded sprint names are used elsewhere  | Grep for hardcoded names before removing                       |
| Deleting fetcher breaks something          | Search for imports of fetcher before deleting                  |
