# E42-S03 Acceptance Criteria

- [ ] Codebase snippet injector produces `ContextFragment[]` with `source: 'codebase'`
- [ ] File search finds relevant files based on task description keywords
- [ ] Symbol lookup extracts and includes referenced function/class definitions
- [ ] Git diffs for recent changes are included when relevant
- [ ] Code is truncated at logical boundaries, never mid-expression
- [ ] Token counts are accurate (within 5% of actual tokenizer output)
- [ ] Total codebase fragments respect the codebase token budget allocation
- [ ] Unit tests cover file search, symbol lookup, diff injection, and truncation
