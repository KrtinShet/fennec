# E01-S02 — Design System + UI Primitives

## Meta

| Field | Value |
|-------|-------|
| Epic | E01 - Next.js Scaffold + Infrastructure |
| Sprint | Sprint 1 |
| Planned Window | Week 1 Day 2-3 |
| Status | Done |

## Goal

Port the design system and UI primitives from the current Vite app to Next.js.

## Deliverables

- All UI primitives: Button, Card, Metric, SectionHeader, EmptyState, StatusDot, Badge, SlidePanel
- Consistent typography and spacing
- Dark theme support
- CSS animations (slide, fade, pulse)

## Dependencies

- E01-S01 (Next.js 15 Project Setup)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/components/ui/index.tsx`, `apps/web-next/src/app/globals.css`
- Build: `pnpm build --filter @fennec/web-next` (0 errors)
- Commit: ac54ce9
- Acceptance: all criteria verified
