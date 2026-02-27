# Sprint 5 - Agent Streaming + Polish

## Status: Planned

## Scope

- Sprint ID: SPR-05
- Duration: Weeks 9-10
- Goal: Stream agent execution into chat, polish the full experience, and cut over from Vite to Next.js

## Committed Stories

| Story ID | Story | Epic | Planned Window |
|----------|-------|------|----------------|
| E07-S01 | [Agent Spawn + Output Streaming](../../epics/epic-07-agent-streaming/stories/story-e07-s01-agent-spawn-streaming/tasks.md) | E07 | Week 9 Day 1-3 |
| E07-S02 | [Structured Agent Output](../../epics/epic-07-agent-streaming/stories/story-e07-s02-structured-output/tasks.md) | E07 | Week 9 Day 3-5 |
| E07-S03 | [Agent Lifecycle Controls](../../epics/epic-07-agent-streaming/stories/story-e07-s03-lifecycle-controls/tasks.md) | E07 | Week 10 Day 1-3 |

## Exit Criteria

- [ ] User can say "build this" in chat and agent spawns, output streams into conversation
- [ ] Tool calls render as collapsible cards with tool-specific views (diff, file, bash)
- [ ] Agent errors render in red-bordered blocks
- [ ] Kill/restart buttons work inline in chat
- [ ] Agent status indicators show spawned → working → completed/stuck
- [ ] Full app build succeeds: `pnpm build --filter @fennec/web-next`
- [ ] All existing functionality from Vite app works in Next.js

## Detailed Plan

- [Execution Plan](./execution-plan.md)
