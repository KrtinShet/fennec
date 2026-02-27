# E05-S03 — Ideas + Proposals + Elaboration

## Meta

| Field | Value |
|-------|-------|
| Epic | E05 - Port Existing Views |
| Sprint | Sprint 4 |
| Planned Window | Week 7 Day 1-3 |
| Status | Planned |

## Goal

Port the ideas, proposals, and elaboration pages to Next.js. These pages support the full SDLC workflow: creating ideas, elaborating them through structured Q&A, formalizing them into proposals, and reviewing/approving proposals.

## Deliverables

- `/projects/[id]/ideas` page with idea list and create form
- `/projects/[id]/proposals` page with proposal list
- `/projects/[id]/proposals/[proposalId]` page for proposal detail and review
- Idea Wizard panel with step-based flow (Create -> Elaborate -> Propose -> Review)
- Elaboration step with interactive Q&A interface

## Dependencies

- E01-S03 (API client for daemon communication)
- E04-S01 (panel infrastructure for the Idea Wizard panel)

## Task Breakdown

- [Tasks](./tasks.md)

## Acceptance Criteria

- [Acceptance](./acceptance.md)
