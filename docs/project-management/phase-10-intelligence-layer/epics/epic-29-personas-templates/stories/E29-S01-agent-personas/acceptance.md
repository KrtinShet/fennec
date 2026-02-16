# E29-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Personas can be created and managed per workspace

- [ ] Creating a persona with name, system prompt, and optional model override succeeds
- [ ] Personas appear in the workspace settings persona list
- [ ] Editing a persona's system prompt persists correctly
- [ ] Deleting a persona removes it from the list

### AC2: Personas inject into agent behavior

- [ ] A thread created with a persona uses the persona's system prompt
- [ ] The persona's model override takes precedence over workspace default
- [ ] Skills assigned to the persona are included in the agent context

### AC3: Personas are selectable when creating threads and tasks

- [ ] Thread creation UI shows a persona dropdown
- [ ] Task creation UI shows a persona dropdown
- [ ] Default persona (if configured) is pre-selected
