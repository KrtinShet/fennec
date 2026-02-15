# E13-S04: Tasks

## T1: Add agent/model selector to thread creation UI

- [x] Create agent selector dropdown component with available agent types
- [x] Display agent name, icon, and brief description for each option
- [x] Default to Claude if no selection is made
- [x] Add the selector to the create thread dialog
- [x] Pass selected agent type to thread creation API call
- [x] Show agent-specific model options (e.g., Claude Opus, Claude Sonnet)

## T2: Add agent selection to thread settings

- [x] Add agent selector to thread settings panel
- [x] Allow changing agent type for threads in "draft" or "awaiting_input" status
- [x] Prevent changing agent type while thread is "working" or "booting"
- [x] Call PATCH `/api/threads/:id` with updated agent type
- [x] Show confirmation when changing agent mid-conversation

## T3: Create agent configuration page in project settings

- [x] Create `apps/web/src/components/settings/agent-settings.tsx`
- [x] Display list of available agents with their status (configured/unconfigured)
- [x] Show credential status for each agent (API key set, OAuth connected, using platform)
- [x] Link to credential management for each agent
- [x] Set default agent for new threads in the project

## T4: Update types to include agent field on thread/task

- [x] Add `agentType: AgentType` field to thread type in `packages/types/`
- [x] Add `agentType: AgentType` field to task type in `packages/types/`
- [x] Add `model: string` optional field for model-specific selection
- [x] Update API schemas to accept and return agent type
- [x] Update DB schema to store agent type on thread and task records
- [x] Update TanStack Query hooks to include agent type in request/response
