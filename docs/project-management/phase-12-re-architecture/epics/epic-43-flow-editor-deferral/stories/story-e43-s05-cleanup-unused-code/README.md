# E43-S05 - Cleanup Unused Code

## Overview

- Epic: [E43 - Flow Editor Strategic Deferral](../../README.md)
- Sprint: SPR-24
- Status: Planned

## Goal

Remove all partially-implemented Flow Editor components, services, types, and dependencies that are no longer needed. After this story, the codebase should have zero flow-related dead code.

## Deliverables

- All flow editor components deleted from `apps/web/src/components/flow-editor/`
- All flow UI components deleted from `apps/web/src/components/flows/`
- Flow types deleted from `apps/web/src/types/flow.ts`
- Flow data hook deleted from `apps/web/src/api/flow.ts`
- `@xyflow/react` dependency removed from `apps/web/package.json`
- All dangling imports cleaned up across the codebase

## Dependencies

- E43-S02 (Remove UI Entry Points) — routes removed before components
- E43-S03 (Preserve API Stubs) — API stubs finalized before cleanup

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
