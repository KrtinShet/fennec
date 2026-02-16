# E24-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Agent receives a context-rich system prompt for every invocation

- [ ] When a user sends a message in a thread, the agent receives a system prompt containing workspace skills, project context, and thread state (not the old hardcoded 3-line prompt)
- [ ] When a task is dispatched from the queue, the agent receives an equivalent context-rich system prompt including the task description and acceptance criteria

### AC2: Workspace skills are injected into the system prompt

- [ ] Skills with `type: rule` appear as behavioral directives in the system prompt (e.g., "Always write tests before implementation")
- [ ] Skills with `type: instruction` appear as procedural guidance (e.g., "When creating tasks, use fennec_create_task MCP tool")
- [ ] Project-level skills override workspace-level skills with the same slug
- [ ] Disabled skills are excluded from the prompt

### AC3: Project context is included when available

- [ ] If the thread is associated with a project that has a linked repository, the system prompt includes the repo URL, tech stack, and directory structure
- [ ] If no repository is linked, the project context section is omitted without errors

### AC4: Token budget is respected

- [ ] The compiled system prompt does not exceed the configured token budget for the target model
- [ ] When the total context exceeds the budget, knowledge docs are truncated first, then thread history, then project context
- [ ] Skills and rules are never truncated regardless of budget pressure
- [ ] A debug log entry records the final token count and any truncation that occurred

### AC5: Thread context provides relevant conversation history

- [ ] For threads with fewer than 20 messages, the full conversation is included as context
- [ ] For threads with more than 20 messages, only the most recent 10 messages are included
- [ ] For task execution threads, the task description, acceptance criteria, and completed dependency names are included
