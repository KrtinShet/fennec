# E05-S02 Tasks — Project Cockpit + Kanban

**Estimate**: 12 hours (2 days)

---

## T1. Project Layout

Create `app/projects/[id]/layout.tsx` to wrap all project sub-pages.

- Provides project context via `useProject(id)` hook (fetches project data)
- Sub-navigation bar for project pages: Overview, Board, Chat, Ideas, Proposals, Decisions, Activity, Documents
- Active tab highlighting based on current route
- Project header with name and key stats (task count, active agents)

---

## T2. Project Overview

Create `app/projects/[id]/page.tsx` as the project overview (cockpit).

- Port `ProjectCockpitView` layout:
  - Project header with stats (total tasks, active agents, open ideas, pending proposals)
  - SDLC pipeline visualization (horizontal flow)
  - Inline agents section showing active/recent agent sessions
  - Recent decisions list (last 5-10 decisions)
- Data fetched from `/api/projects/:id`, `/api/tasks?projectId=X`, `/api/agents`, `/api/decisions?projectId=X`

---

## T3. SDLC Pipeline

Port the `SDLCPipeline` component.

- Horizontal connected nodes representing the SDLC stages:
  Ideas -> Elaborating -> Proposals -> Open -> Assigned -> In Progress -> Review -> Done
- Each node shows the count of items in that stage
- Active stages (with items) have a subtle pulse animation
- Nodes are clickable — navigate to the relevant view filtered by that stage
- Connected with lines/arrows between stages

---

## T4. Kanban Board

Create `app/projects/[id]/board/page.tsx` with the Kanban board.

- Port `KanbanBoard` component
- 5 columns: Open, Assigned, In Progress, Review, Done
- Task cards show: title, priority badge, workflow type (full/light), time since creation
- Expandable cards with full task details (description, acceptance criteria)
- Clicking a task card opens the `task-detail` panel (from E04 panel infrastructure)

---

## T5. Drag-Drop

Add drag-and-drop capability to the Kanban board.

- Use `@hello-pangea/dnd` for drag-drop between columns
- Float-based `sort_order` for reordering within a column
- On drop: `PATCH /api/tasks/:id` to update status (and sort_order if reordered)
- Optimistic UI update — move card immediately, revert if API fails
- Visual feedback: drag ghost, drop zone highlighting

---

## T6. Verification

- Project overview page shows all sections (stats, SDLC pipeline, agents, decisions)
- SDLC pipeline displays correct counts per stage
- Kanban board renders with real tasks from the database
- Drag-drop moves tasks between columns and persists the status change
- Task cards expand to show full details
- Clicking a task opens the task-detail panel
