# E42-S02 Acceptance Criteria

- [ ] Thread history compiler produces `ContextFragment[]` conforming to the schema
- [ ] Messages are scored with combined recency + relevance scoring
- [ ] Recent messages (last 5 turns) are always included
- [ ] Older messages are summarized rather than silently dropped
- [ ] Output respects the thread_history token budget allocation
- [ ] Chronological ordering is preserved in the output fragments
- [ ] Unit tests cover scoring, selection, and edge cases
- [ ] Compiler handles empty threads and single-message threads gracefully
