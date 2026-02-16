# E26-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Skills are automatically loaded and injected into every agent session

- [x] Turn processor loads effective skills before spawning the agent
- [x] Queue processor loads effective skills before task execution
- [x] Skills appear in the agent's system prompt / context

### AC2: Skills are formatted correctly in agent context

- [x] Skills are grouped by type (instructions, rules, templates)
- [x] Each skill includes its name for traceability
- [x] Format is clean and readable (structured sections, not raw JSON)

### AC3: Disabled skills are excluded

- [x] Skills with `enabled: false` do not appear in agent context
- [x] Project-level disabled overrides exclude workspace skills

### AC4: Skills work for both interactive threads and autonomous task execution

- [x] Interactive thread messages include skills in agent prompt
- [x] Autonomous task queue execution includes skills in agent prompt
- [x] Daemon adapter passes skills to the agent CLI process
