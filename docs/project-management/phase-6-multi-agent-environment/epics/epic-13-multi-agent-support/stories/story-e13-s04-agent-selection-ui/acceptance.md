# E13-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can select agent when creating threads

- [ ] Thread creation dialog shows agent selector with all available agents
- [ ] Selected agent type is stored on the created thread
- [ ] Default agent is Claude when no selection is made

### AC2: Agent can be changed in thread settings

- [ ] Thread settings show current agent type
- [ ] Agent type can be changed for eligible threads (draft, awaiting_input)
- [ ] Changing agent is blocked for active threads (working, booting)

### AC3: Project settings show agent configuration

- [ ] Agent configuration page lists all supported agents
- [ ] Each agent shows whether credentials are configured
- [ ] Default agent for the project can be set

### AC4: Types are consistent across frontend, API, and database

- [ ] Thread and task types include agentType field
- [ ] API accepts and returns agent type on CRUD operations
- [ ] Database stores agent type on thread and task records
