# SPR-01 Execution Plan

## Week 1 Day 1-2

- [x] [E01-S01 - Next.js 15 Project Setup](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s01-project-setup/tasks.md)

## Week 1 Day 2-3

- [x] [E01-S02 - Design System + UI Primitives](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s02-design-system/tasks.md)

## Week 1 Day 4-5

- [x] [E01-S03 - API Client Layer + Real-time Hooks](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s03-api-client/tasks.md)

## Week 2 Day 1-2

- [x] [E01-S04 - Layout Shell](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s04-layout-shell/tasks.md)

## Week 2 Day 3

- [x] [E02-S01 - Chat DB Schema](../../epics/epic-02-chat-backend/stories/story-e02-s01-db-schema/tasks.md)

## Week 2 Day 4-5

- [x] [E02-S02 - Thread CRUD Routes](../../epics/epic-02-chat-backend/stories/story-e02-s02-thread-crud/tasks.md)

## Sprint Cadence

- Daily standup: track blockers and story progress.
- Mid-sprint review: re-plan only if exit criteria are at risk.
- Sprint demo and retrospective: capture carry-over decisions explicitly.

## Parallel Tracks

E01 stories are sequential (each builds on previous). E02-S01 and E02-S02 are independent of E01-S04 and can start once E01-S03 is done (API client needed). However, DB schema (E02-S01) has no code dependency on E01, so it can start earlier if needed.
