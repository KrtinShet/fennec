# E01-S04 — Layout Shell

## Meta

| Field | Value |
|-------|-------|
| Epic | E01 - Next.js Scaffold + Infrastructure |
| Sprint | Sprint 1 |
| Planned Window | Week 2 Day 1-2 |
| Status | Done |

## Goal

Build the three-column layout shell with sidebar navigation, breadcrumbs, and command bar.

## Deliverables

- Root layout with sidebar, main content area, and universal context panel slot
- Collapsible sidebar navigation with global and project-scoped sections
- Dynamic breadcrumb header
- Cmd+K command bar for quick navigation
- Status bar with daemon connection indicator

## Dependencies

- E01-S01 (Next.js 15 Project Setup)
- E01-S02 (Design System + UI Primitives)
- E01-S03 (API Client Layer + Real-time Hooks)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/app/layout.tsx`, `apps/web-next/src/components/layout/sidebar.tsx`, `apps/web-next/src/components/layout/breadcrumbs.tsx`, `apps/web-next/src/components/layout/command-bar.tsx`, `apps/web-next/src/components/layout/status-bar.tsx`
- Build: `pnpm build --filter @fennec/web-next` (0 errors)
- Commit: 3f62cfd
- Acceptance: all criteria verified
