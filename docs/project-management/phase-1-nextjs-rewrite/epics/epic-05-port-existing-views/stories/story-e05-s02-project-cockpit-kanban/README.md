# E05-S02 — Project Cockpit + Kanban

## Meta

| Field | Value |
|-------|-------|
| Epic | E05 - Port Existing Views |
| Sprint | Sprint 3 |
| Planned Window | Week 6 Day 1-5 |
| Status | Planned |

## Goal

Port the Project Cockpit (single-project overview page) and Kanban board to Next.js. The cockpit provides a high-level view of a project's SDLC pipeline, active agents, and recent decisions. The Kanban board provides drag-and-drop task management across workflow columns.

## Deliverables

- `/projects/[id]` page with SDLC pipeline visualization, agents section, decisions
- `/projects/[id]/board` page with 5-column Kanban board
- Drag-and-drop between Kanban columns with database persistence
- Project layout with sub-navigation

## Dependencies

- E05-S01 (project listing and navigation)
- E01-S03 (API client)

## Task Breakdown

- [Tasks](./tasks.md)

## Acceptance Criteria

- [Acceptance](./acceptance.md)
