# E42-S03 Acceptance Criteria

- [x] Codebase snippet injector produces `ContextFragment[]` with `source: 'codebase_snippets'`
- [x] File search finds relevant files based on task description keywords
- [x] Symbol lookup extracts and includes referenced function/class definitions
- [x] Git diffs for recent changes are included when relevant
- [x] Code is truncated at logical boundaries, never mid-expression
- [x] Token counts are accurate (within 5% of actual tokenizer output)
- [x] Total codebase fragments respect the codebase token budget allocation
- [x] Unit tests cover file search, symbol lookup, diff injection, and truncation (32 tests)
