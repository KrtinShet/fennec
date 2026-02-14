# Phase 7: Frontend Completion

## Overview

Phase 7 completes the web frontend by migrating all mock data hooks to real API endpoints, redesigning the thread view for web agent interaction (split chat + terminal layout), and adding a command bar for fast navigation. This phase transforms the frontend from a prototype with mock data into a fully functional production interface.

## Goals

- Remove all mock data and wire every frontend hook to real API endpoints
- Redesign thread view with split panel layout (chat + terminal)
- Polish message rendering with tool calls, diffs, cost indicators, and timestamps
- Add command bar (Cmd+K) for fast entity search and navigation

## Epics

| ID  | Epic                                                                               | Priority | Dependencies                                | Sprint |
| --- | ---------------------------------------------------------------------------------- | -------- | ------------------------------------------- | ------ |
| E15 | [Mock-to-Real API Migration](./epics/epic-15-mock-to-real-api-migration/README.md) | MEDIUM   | E03 (API services)                          | SPR-07 |
| E16 | [Thread View Redesign](./epics/epic-16-thread-view-redesign/README.md)             | HIGH     | E09 (chat components), E10 (terminal panel) | SPR-08 |
| E17 | [Command Bar](./epics/epic-17-command-bar/README.md)                               | MEDIUM   | None                                        | SPR-08 |

## Timeline

- **SPR-07** (Week 13-14): Mock-to-real API migration
- **SPR-08** (Week 15-16): Thread view redesign + Command bar

## Success Criteria

- [ ] No mock data remains in the codebase; `apps/web/src/api/mock/` directory is deleted
- [ ] All hooks call real API endpoints and handle loading/error states correctly
- [ ] Thread view displays chat and terminal in a resizable split panel layout
- [ ] Messages render tool calls, diffs, costs, and timestamps beautifully
- [ ] Cmd+K opens command bar with fuzzy search across all entities
- [ ] All Vitest and Playwright tests pass after migration
