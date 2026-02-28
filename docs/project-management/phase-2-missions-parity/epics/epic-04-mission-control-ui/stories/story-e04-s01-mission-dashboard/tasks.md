# E04-S01 Task Breakdown

## T1. API Client & Hooks

- [ ] Add mission types to `apps/web/src/lib/types.ts`: Mission, MissionMilestone, MissionEvent
- [ ] Add mission API methods to `apps/web/src/lib/api.ts`: missions.list, missions.get, missions.start, missions.pause, missions.resume, missions.cancel, missions.events
- [ ] Create `useMissions(projectId)` hook in `apps/web/src/hooks/use-queries.ts`
- [ ] Create `useMission(missionId)` hook with milestone + event data
- [ ] Add real-time invalidation via WebSocket mission events

## T2. Mission List Page

- [ ] Create `apps/web/src/app/projects/[id]/missions/page.tsx`
- [ ] List all missions for project with: title, status badge, progress bar, created date, duration
- [ ] Status badges: planning (gray), approved (blue), executing (yellow), validating (purple), completed (green), failed (red), paused (orange)
- [ ] Progress bar showing completedTasks / totalTasks
- [ ] Click to navigate to mission detail
- [ ] "Start Mission" button linking to decompose flow

## T3. Mission Detail View

- [ ] Create `apps/web/src/app/projects/[id]/missions/[missionId]/page.tsx`
- [ ] Header: mission title, intent, status, elapsed time
- [ ] Milestone timeline: vertical stepper showing milestone progression
  - Each milestone: title, status icon, task count, validation result
  - Expanded view shows tasks within milestone
- [ ] Task table within each milestone: title, status, agent session link, duration
- [ ] Overall progress: circular progress indicator + stats

## T4. Mission Components

- [ ] Create `apps/web/src/components/views/missions/` directory
- [ ] `mission-card.tsx` — Card for mission list
- [ ] `milestone-timeline.tsx` — Vertical stepper for milestones
- [ ] `mission-progress.tsx` — Progress ring + stats
- [ ] `mission-header.tsx` — Title + controls bar
- [ ] `validation-result.tsx` — Show build/test output from validation

## T5. Real-Time Updates

- [ ] Subscribe to WebSocket for mission events
- [ ] Auto-update milestone status when events arrive
- [ ] Show animated progress (task starting, completing, milestone transitioning)
- [ ] Desktop notification when mission completes or fails

---

Total Estimate: 3 days
