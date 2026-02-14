# E13-S04: Agent Selection UI

## Description

Add UI components that let users select which AI agent/model to use when creating threads and in thread/project settings. Update types to include the agent field on threads and tasks.

## Sprint

SPR-06 (Week 11 Day 4-5)

## Dependencies

E13-S01 (agent types must be defined).

## Deliverables

- Agent/model selector component in thread creation
- Agent selection in thread settings
- Agent configuration page in project settings
- Updated types with agent field

## Files Modified/Created

- `apps/web/src/components/thread/create-thread-dialog.tsx` (add agent selector)
- `apps/web/src/components/thread/thread-settings.tsx` (add agent selector)
- `apps/web/src/components/settings/agent-settings.tsx` (new)
- `packages/types/src/thread.ts` (add agent field)
- `packages/types/src/task.ts` (add agent field)
