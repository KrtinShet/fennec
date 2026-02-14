# E13-S04: Tasks

## T1: Add agent/model selector to thread creation UI

- [ ] Create agent selector dropdown component with available agent types
- [ ] Display agent name, icon, and brief description for each option
- [ ] Default to Claude if no selection is made
- [ ] Add the selector to the create thread dialog
- [ ] Pass selected agent type to thread creation API call
- [ ] Show agent-specific model options (e.g., Claude Opus, Claude Sonnet)

## T2: Add agent selection to thread settings

- [ ] Add agent selector to thread settings panel
- [ ] Allow changing agent type for threads in "draft" or "awaiting_input" status
- [ ] Prevent changing agent type while thread is "working" or "booting"
- [ ] Call PATCH `/api/threads/:id` with updated agent type
- [ ] Show confirmation when changing agent mid-conversation

## T3: Create agent configuration page in project settings

- [ ] Create `apps/web/src/components/settings/agent-settings.tsx`
- [ ] Display list of available agents with their status (configured/unconfigured)
- [ ] Show credential status for each agent (API key set, OAuth connected, using platform)
- [ ] Link to credential management for each agent
- [ ] Set default agent for new threads in the project

## T4: Update types to include agent field on thread/task

- [ ] Add `agentType: AgentType` field to thread type in `packages/types/`
- [ ] Add `agentType: AgentType` field to task type in `packages/types/`
- [ ] Add `model: string` optional field for model-specific selection
- [ ] Update API schemas to accept and return agent type
- [ ] Update DB schema to store agent type on thread and task records
- [ ] Update TanStack Query hooks to include agent type in request/response
