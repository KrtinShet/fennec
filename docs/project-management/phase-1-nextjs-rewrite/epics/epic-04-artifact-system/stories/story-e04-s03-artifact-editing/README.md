# E04-S03 — Interactive Artifact Editing

## Meta

| Field | Value |
|-------|-------|
| Epic | E04 - Artifact System + Universal Context Panel |
| Sprint | Sprint 3 |
| Planned Window | Week 6 Day 1-2 |
| Status | Planned |

## Goal

Allow users to edit artifacts (diagrams and documents) directly in the universal context panel. Port the existing DiagramEditor, add a markdown editor, and implement a save workflow with auto-save drafts.

## Deliverables

- Diagram editor in panel (textarea + live preview, ported from DiagramEditor)
- Markdown editor with live preview
- Save workflow: auto-save draft to localStorage, explicit save to DB
- "New Diagram" and "New Document" creation from the panel

## Dependencies

- E04-S02 (document rendering must work before editing can be layered on)

## Task Breakdown

- [Tasks](./tasks.md)

## Acceptance Criteria

- [Acceptance](./acceptance.md)
