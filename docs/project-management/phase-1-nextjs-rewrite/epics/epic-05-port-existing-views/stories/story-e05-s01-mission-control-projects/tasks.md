# E05-S01 Tasks — Mission Control + Projects

**Estimate**: 8 hours (1 day)

---

## T1. Mission Control Page

Create `app/dashboard/page.tsx` as the main Mission Control view.

- Port `MissionControlView` layout: three-column grid (AttentionQueue top, LiveWorkStream left, SystemPulse right)
- Use React Query hooks instead of `usePolling` for data fetching
- Use `useDaemonEvents` for real-time WebSocket event updates
- Page should be the default landing page after login/load

---

## T2. Port AttentionQueue

Horizontal bar of clickable chips showing items that need attention.

- Stuck agents (agents running longer than threshold)
- Pending reviews (proposals awaiting approval)
- Proposal reviews (submitted proposals)
- CI failures (recent `ci.failed` events)
- Each chip is clickable and opens the appropriate panel:
  - Stuck agent -> `agent-theater` panel
  - Pending review -> `task-detail` panel
  - Proposal review -> `idea-wizard` panel

---

## T3. Port LiveWorkStream

Typed event timeline replacing the generic ActivityFeed.

- Event types get distinct renderers:
  - Task status changes: animated pill with status color transition
  - Agent lifecycle (spawn/complete/fail): card with "View" link to agent theater
  - CI/PR status: cards with GitHub links
- Real-time updates via WebSocket subscription
- Scrollable list with newest events at top

---

## T4. Port SystemPulse

Right column showing system health metrics.

- Agent dots: pulsing green when active, grey when idle
- Cost burn rate: today's spend and trend
- Task velocity: tasks completed today and this week
- Project quick-nav: clickable project badges linking to `/projects/[id]`
- Data fetched via `/api/costs/summary`, `/api/agents`, `/api/tasks`

---

## T5. Projects Page

Create `app/projects/page.tsx` for the project listing.

- List all projects as cards (name, path, task count, last activity)
- Create project form or modal (`POST /api/projects` with name and path)
- Click on a project card navigates to `/projects/[id]`
- Port from existing `ProjectsView` component

---

## T6. Verification

- Dashboard renders with real data from the daemon API
- Attention queue shows real items and chips are clickable
- Live work stream shows typed events from WebSocket in real time
- System pulse shows agent status, costs, and velocity
- Projects page lists all projects, create works, click navigates
