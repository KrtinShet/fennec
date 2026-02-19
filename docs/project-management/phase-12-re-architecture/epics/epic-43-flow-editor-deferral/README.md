# E43 - Flow Editor Strategic Deferral

Formally defer the Flow Editor feature with documented rationale, API stubs preserved, UI entry points removed, and a future spec written for when it gets implemented.

## Priority

LOW — The Flow Editor is a future capability that competes with threads for the same job (define and run sequences of operations). Deferring it cleanly now prevents dead code accumulation, makes threads the singular entry point, and sets up a clear path for future implementation.

## Dependencies

- E46 (Frontend State Simplification) — removing UI entry points aligns with frontend cleanup

## Sprint Coverage

- SPR-24

## Stories

| Story ID | Story                                                                                | Sprint | Status  |
| -------- | ------------------------------------------------------------------------------------ | ------ | ------- |
| E43-S01  | [Rationale Documentation](./stories/story-e43-s01-rationale-documentation/README.md) | SPR-24 | Done    |
| E43-S02  | [Remove UI Entry Points](./stories/story-e43-s02-remove-ui-entry-points/README.md)   | SPR-24 | Planned |
| E43-S03  | [Preserve API Stubs](./stories/story-e43-s03-preserve-api-stubs/README.md)           | SPR-24 | Done    |
| E43-S04  | [Future Spec Document](./stories/story-e43-s04-future-spec-document/README.md)       | SPR-24 | Planned |
| E43-S05  | [Cleanup Unused Code](./stories/story-e43-s05-cleanup-unused-code/README.md)         | SPR-24 | Planned |

## Progress Snapshot

- [x] E43-S01 Rationale Documentation
- [ ] E43-S02 Remove UI Entry Points
- [x] E43-S03 Preserve API Stubs
- [ ] E43-S04 Future Spec Document
- [ ] E43-S05 Cleanup Unused Code

## Files Affected

### `apps/web/src/components/flows/` (7 files)

- `approval-card.tsx`
- `flow-config-form.tsx`
- `flow-run-monitor.tsx`
- `pipeline-view.tsx`
- `step-result.tsx`
- `template-picker.tsx`
- `webhook-mapping.tsx`

### `apps/web/src/components/flow-editor/` (6 files)

- `action-node.tsx`
- `condition-node.tsx`
- `flow-editor-toolbar.tsx`
- `flow-editor.tsx`
- `trigger-node.tsx`
- `index.ts`

### `apps/web/src/` (2 files)

- `types/flow.ts`
- `api/flow.ts`

### `apps/api/src/` (3 files)

- `routes/flow.ts`
- `services/flow.ts`
- `services/flow-engine.ts`

### Dependencies to Remove

- `@xyflow/react` (React Flow / XYFlow) from `apps/web/package.json`

## ADR

- [ADR-001: Defer Flow Editor](../../../../adr/ADR-001-defer-flow-editor.md)

## Story Folder

- [Story Index](./stories/README.md)
