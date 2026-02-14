# E17-S01: Command Bar Implementation

## Description

Implement a command bar (Cmd+K) with entity search across threads, tasks, projects, and repositories. Includes quick actions, recent history, and fuzzy search with scoring.

## Sprint

SPR-08 (Week 15 Day 1-3)

## Dependencies

None. Standalone feature.

## Deliverables

- Command palette component (using cmdk or custom)
- Cmd+K keyboard shortcut to toggle
- Entity search across threads, tasks, projects, repositories
- Quick actions: Create Thread, Create Task, Switch Workspace
- Recent history (last 10 accessed items)
- Fuzzy search with scoring

## Files Modified/Created

- `apps/web/src/components/command-bar/command-bar.tsx` (new)
- `apps/web/src/components/command-bar/search-results.tsx` (new)
- `apps/web/src/components/command-bar/quick-actions.tsx` (new)
- `apps/web/src/components/command-bar/recent-history.tsx` (new)
- `apps/web/src/hooks/use-command-bar.ts` (new)
