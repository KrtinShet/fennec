# E05-S04 Tasks — Decisions, Activity, Settings

**Estimate**: 8 hours (1 day)

---

## T1. Decisions Page

Create `app/projects/[id]/decisions/page.tsx`.

- List decisions for a project from `GET /api/decisions?projectId=X`
- Each decision shows: title, rationale, context, timestamp
- Chronological order (newest first)
- Port from existing `DecisionsView` component
- Optional: "Log Decision" button to create new decisions via `POST /api/decisions`

---

## T2. Activity Page

Create `app/projects/[id]/activity/page.tsx`.

- Port `ActivityFeed` component as a full-page real-time event stream
- Filter buttons by event type: task, agent, CI, PR, review, knowledge
- Expandable event details (click to see full payload)
- Real-time updates via WebSocket subscription (filtered by project)
- Data from `GET /api/events?projectId=X&type=Y&limit=Z`
- Infinite scroll or "Load more" for historical events

---

## T3. Costs Page

Create `app/costs/page.tsx` (global, not project-scoped).

- Port `CostView` with:
  - Summary metrics: total cost, total tokens, event count
  - Per-project breakdown table
  - Per-task breakdown table
- Data from `GET /api/costs/summary` and `GET /api/costs/breakdown`
- Charts for cost trends if time allows (otherwise plain tables)
- Optional project filter via query parameter

---

## T4. Settings Page

Create `app/settings/page.tsx`.

- Port `SettingsView`:
  - Daemon health status (from `GET /api/health`)
  - API configuration display (daemon URL, connection status)
  - Feature toggles (if any are configurable)
- Read-only for now — settings mutation can be added later

---

## T5. Diagrams/Documents Page

Create `app/projects/[id]/documents/page.tsx`.

- List diagrams for a project from `GET /api/diagrams?projectId=X`
- Show diagram title, type badge, last updated timestamp
- Click opens the diagram in the artifact panel (from E04)
- "New Diagram" button to create a new diagram (opens artifact panel in create mode)

---

## T6. Verification

- Decisions page renders with real data and shows title, rationale, context
- Activity stream shows live events and filters work correctly
- Costs page aggregates correctly with per-project and per-task breakdowns
- Settings page shows daemon health status
- Documents page lists diagrams and opens them in the artifact panel
