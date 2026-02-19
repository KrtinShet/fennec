# E42-S02 Task Breakdown

## T1. Build thread message extraction

- [ ] Create `apps/api/src/services/context-pipeline/thread-history-compiler.ts`
- [ ] Query thread messages by threadId with pagination support
- [ ] Filter out system-internal messages that aren't relevant to agent context
- [ ] Map messages to raw `ContextFragment[]` with `source: 'thread_history'`

## T2. Implement recency scoring

- [ ] Apply exponential decay scoring based on message age relative to current turn
- [ ] Recent messages (last 5) get maximum score (1.0)
- [ ] Messages older than N turns decay exponentially toward a floor score
- [ ] Make decay rate configurable via `PipelineConfig`

## T3. Implement relevance scoring

- [ ] Score messages higher if they mention entities related to the current task
- [ ] Weight user messages higher than assistant messages for intent context
- [ ] Score messages with code blocks or file references higher for technical context
- [ ] Combine recency and relevance scores into a final composite score

## T4. Implement message selection and truncation

- [ ] Sort fragments by composite score descending
- [ ] Select top-N fragments that fit within the thread history token budget
- [ ] For excluded messages, generate a brief summary fragment ("N earlier messages about X")
- [ ] Ensure chronological ordering is preserved in the final output

## T5. Write unit tests

- [ ] Test recency scoring with known message timestamps
- [ ] Test relevance scoring with various message types
- [ ] Test budget enforcement (fragments fit within token limit)
- [ ] Test edge cases: empty thread, single message, very long thread (1000+ messages)

---

Total Estimate: 8 hours
