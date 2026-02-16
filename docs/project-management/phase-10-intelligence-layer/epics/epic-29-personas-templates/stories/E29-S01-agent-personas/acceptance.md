# E29-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Personas can be created and managed per workspace

- [x] Creating a persona with name, system prompt, and optional model override succeeds
- [x] Personas appear in the workspace settings persona list
- [x] Editing a persona's system prompt persists correctly
- [x] Deleting a persona removes it from the list

### AC2: Personas inject into agent behavior

- [x] A thread created with a persona uses the persona's system prompt
- [x] The persona's model override takes precedence over workspace default
- [x] Skills assigned to the persona are included in the agent context

### AC3: Personas are selectable when creating threads and tasks

- [x] Thread creation UI shows a persona dropdown
- [x] Task creation UI shows a persona dropdown
- [x] Default persona (if configured) is pre-selected
