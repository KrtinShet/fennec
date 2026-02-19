# E42-S02 Task Breakdown

## T1. Build thread message extraction

- [x] Create `apps/api/src/services/context-pipeline/thread-history-compiler.ts`
- [x] Query thread messages by threadId with pagination support
- [x] Filter out system-internal messages that aren't relevant to agent context
- [x] Map messages to raw `ContextFragment[]` with `source: 'conversation_history'`

## T2. Implement recency scoring

- [x] Apply exponential decay scoring based on message age relative to current turn
- [x] Recent messages (last 5) get maximum score (1.0)
- [x] Messages older than N turns decay exponentially toward a floor score
- [x] Make decay rate configurable via `PipelineConfig`

## T3. Implement relevance scoring

- [x] Score messages higher if they mention entities related to the current task
- [x] Weight user messages higher than assistant messages for intent context
- [x] Score messages with code blocks or file references higher for technical context
- [x] Combine recency and relevance scores into a final composite score

## T4. Implement message selection and truncation

- [x] Sort fragments by composite score descending
- [x] Select top-N fragments that fit within the thread history token budget
- [x] For excluded messages, generate a brief summary fragment ("N earlier messages about X")
- [x] Ensure chronological ordering is preserved in the final output

## T5. Write unit tests

- [x] Test recency scoring with known message timestamps
- [x] Test relevance scoring with various message types
- [x] Test budget enforcement (fragments fit within token limit)
- [x] Test edge cases: empty thread, single message, very long thread (1000+ messages)

---

Total Estimate: 8 hours
