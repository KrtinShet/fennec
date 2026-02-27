# E01-S01 — Next.js 15 Project Setup

## Meta

| Field | Value |
|-------|-------|
| Epic | E01 - Next.js Scaffold + Infrastructure |
| Sprint | Sprint 1 |
| Planned Window | Week 1 Day 1-2 |
| Status | Done |

## Goal

Create the Next.js 15 app in `apps/web-next/` integrated with the pnpm/Turborepo monorepo.

## Deliverables

- Next.js 15 app with App Router
- Turborepo integration (build, dev, typecheck pipelines)
- TailwindCSS 4 configured with Fennec theme tokens
- TypeScript strict mode with all required compiler flags
- Dev server running at localhost:3000

## Dependencies

- None

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/package.json`, `apps/web-next/next.config.ts`, `apps/web-next/tsconfig.json`, `apps/web-next/src/app/layout.tsx`, `apps/web-next/src/app/globals.css`
- Build: `pnpm build --filter @fennec/web-next` (0 errors)
- Commit: 7ce5359
- Acceptance: all criteria verified
