# E16-S02: Thread Header & Controls

## Description

Redesign the thread header to display agent execution status, action buttons (Stop, Mark Complete, Open Terminal, Open PR, View Diff), agent model info, lock status, and branch/commit information.

## Sprint

SPR-08 (Week 15 Day 2-3)

## Dependencies

E16-S01 (split panel layout must exist for terminal toggle).

## Deliverables

- Thread header with status badge showing execution state
- Action buttons for controlling thread execution
- Agent model/provider info display
- Lock status indicator
- Branch name and commit info display

## Files Modified/Created

- `apps/web/src/components/thread/thread-header.tsx` (redesigned)
- `apps/web/src/components/thread/status-badge.tsx` (new)
- `apps/web/src/components/thread/thread-actions.tsx` (new)
