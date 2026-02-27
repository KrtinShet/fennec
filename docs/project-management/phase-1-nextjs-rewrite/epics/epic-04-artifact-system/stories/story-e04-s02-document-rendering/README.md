# E04-S02 — Document Rendering + Persistence

## Meta

| Field | Value |
|-------|-------|
| Epic | E04 - Artifact System + Universal Context Panel |
| Sprint | Sprint 3 |
| Planned Window | Week 5 Day 3-5 |
| Status | Planned |

## Goal

Render artifacts (Mermaid diagrams, markdown documents) in the universal context panel and persist them to the database. Port the existing MermaidRenderer, add markdown rendering, and wire up the diagrams API for save/load.

## Deliverables

- MermaidRenderer ported to Next.js (dynamic import, SSR-safe)
- Markdown document renderer in the artifact panel
- Document save/load via the daemon diagrams API (`POST/GET /api/diagrams`)
- "Open in panel" button for chat message artifacts

## Dependencies

- E04-S01 (panel infrastructure must be in place)

## Task Breakdown

- [Tasks](./tasks.md)

## Acceptance Criteria

- [Acceptance](./acceptance.md)
