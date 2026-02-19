# E42-S02 Acceptance Criteria

- [x] Thread history compiler produces `ContextFragment[]` conforming to the schema
- [x] Messages are scored with combined recency + relevance scoring
- [x] Recent messages (last 5 turns) are always included
- [x] Older messages are summarized rather than silently dropped
- [x] Output respects the thread_history token budget allocation
- [x] Chronological ordering is preserved in the output fragments
- [x] Unit tests cover scoring, selection, and edge cases (23 tests)
- [x] Compiler handles empty threads and single-message threads gracefully
