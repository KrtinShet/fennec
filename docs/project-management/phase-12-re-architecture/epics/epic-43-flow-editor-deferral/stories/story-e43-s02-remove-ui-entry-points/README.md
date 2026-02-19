# E43-S02 - Remove UI Entry Points

## Overview

- Epic: [E43 - Flow Editor Strategic Deferral](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Remove all Flow Editor navigation items, buttons, routes, and page components from the web frontend. After this story, there should be zero UI paths that lead to Flow Editor functionality.

## Deliverables

- All Flow Editor nav items removed from sidebar/header navigation
- All Flow Editor routes removed from Next.js app router
- All Flow Editor page components removed
- Navigation tests updated to reflect removal
- No broken links or dead routes remaining

## Dependencies

- E43-S01 (Rationale Documentation) — ADR should be written before code removal begins

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
