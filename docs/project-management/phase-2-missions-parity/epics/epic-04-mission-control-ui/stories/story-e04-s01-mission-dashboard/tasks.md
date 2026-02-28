# E04-S01 Task Breakdown

## T1. API Client & Hooks

- [x] Add mission types to `apps/web/src/lib/types.ts`: Mission, MissionMilestone, MissionEvent
- [x] Add mission API methods to `apps/web/src/lib/api.ts`: missions.list, missions.get, missions.start, missions.pause, missions.resume, missions.cancel, missions.events
- [x] Create `useMissions(projectId)` hook in `apps/web/src/hooks/use-queries.ts`
- [x] Create `useMission(missionId)` hook with milestone + event data
- [x] Add real-time invalidation via WebSocket mission events

## T2. Mission List Page

- [x] Create `apps/web/src/app/projects/[id]/missions/page.tsx`
- [x] List all missions for project with: title, status badge, progress bar, created date, duration
- [x] Status badges: planning (gray), approved (blue), executing (yellow), validating (purple), completed (green), failed (red), paused (orange)
- [x] Progress bar showing completedTasks / totalTasks
- [x] Click to navigate to mission detail
- [x] "Start Mission" button linking to decompose flow

## T3. Mission Detail View

- [x] Create `apps/web/src/app/projects/[id]/missions/[missionId]/page.tsx`
- [x] Header: mission title, intent, status, elapsed time
- [x] Milestone timeline: vertical stepper showing milestone progression
  - Each milestone: title, status icon, task count, validation result
  - Expanded view shows tasks within milestone
- [x] Task table within each milestone: title, status, agent session link, duration
- [x] Overall progress: circular progress indicator + stats

## T4. Mission Components

- [x] Create `apps/web/src/components/views/missions/` directory
- [x] `mission-card.tsx` — Card for mission list
- [x] `milestone-timeline.tsx` — Vertical stepper for milestones
- [x] `mission-progress.tsx` — Progress ring + stats
- [x] `mission-header.tsx` — Title + controls bar
- [x] `validation-result.tsx` — Show build/test output from validation

## T5. Real-Time Updates

- [x] Subscribe to WebSocket for mission events
- [x] Auto-update milestone status when events arrive
- [x] Show animated progress (task starting, completing, milestone transitioning)
- [x] Desktop notification when mission completes or fails

---

Total Estimate: 3 days
