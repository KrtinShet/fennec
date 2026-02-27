# Sprint 1 - Foundation

## Status: Done

## Scope

- Sprint ID: SPR-01
- Duration: Weeks 1-2
- Goal: Stand up the Next.js 15 application with design system, API client, layout shell, and chat database schema with thread CRUD routes

## Committed Stories

| Story ID | Story | Epic | Planned Window |
|----------|-------|------|----------------|
| E01-S01 | [Next.js 15 Project Setup](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s01-project-setup/tasks.md) | E01 | Week 1 Day 1-2 |
| E01-S02 | [Design System + UI Primitives](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s02-design-system/tasks.md) | E01 | Week 1 Day 2-3 |
| E01-S03 | [API Client Layer + Real-time Hooks](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s03-api-client/tasks.md) | E01 | Week 1 Day 4-5 |
| E01-S04 | [Layout Shell](../../epics/epic-01-nextjs-scaffold/stories/story-e01-s04-layout-shell/tasks.md) | E01 | Week 2 Day 1-2 |
| E02-S01 | [Chat DB Schema](../../epics/epic-02-chat-backend/stories/story-e02-s01-db-schema/tasks.md) | E02 | Week 2 Day 3 |
| E02-S02 | [Thread CRUD Routes](../../epics/epic-02-chat-backend/stories/story-e02-s02-thread-crud/tasks.md) | E02 | Week 2 Day 4-5 |

## Exit Criteria

- [x] `pnpm build --filter @fennec/web-next` compiles successfully
- [x] Next.js dev server serves at localhost:3000 with sidebar nav and layout
- [x] API client can fetch projects, tasks, agents from daemon at :4567
- [x] WebSocket/SSE hook receives real-time events
- [x] `chat_threads` and `chat_messages` tables exist in PostgreSQL
- [x] Thread CRUD API routes pass basic tests

## Detailed Plan

- [Execution Plan](./execution-plan.md)
