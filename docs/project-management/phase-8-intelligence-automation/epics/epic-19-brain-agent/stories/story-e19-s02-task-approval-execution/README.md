# E19-S02: Task Approval & Execution

## Description

Implement the approval workflow for task proposals: users can approve, edit, or dismiss proposals. Approved proposals create task records with dependencies, and tasks queue for execution in dependency order. The brain agent reviews completed task output for quality.

## Sprint

SPR-09 (Week 17 Day 3-5)

## Dependencies

E19-S01 (mission decomposition pipeline must produce task proposals).

## Deliverables

- TaskProposal card component with approve/edit/dismiss actions
- Approved proposals create task records with dependency metadata
- Tasks queue for execution in dependency order
- Brain agent reviews completed task output

## Files Modified/Created

- `apps/web/src/components/thread/task-proposal-card.tsx` (updated)
- `apps/api/src/services/task-queue.ts` (updated)
- `apps/api/src/services/brain-agent.ts` (updated with review logic)
- `packages/db/src/schema/task.ts` (updated with dependency fields)
