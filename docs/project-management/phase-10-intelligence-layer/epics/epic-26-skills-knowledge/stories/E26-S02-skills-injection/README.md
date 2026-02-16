# E26-S02: Skills Injection into Agent Context

## Description

Skills load at agent spawn time and inject into the agent's system prompt. This applies to both interactive thread conversations (via turn processor) and autonomous task execution (via queue processor). A prompt formatting module structures skills by type for clear, traceable agent guidance.

## Sprint

SPR-14 (Week 5 Day 3-5)

## Dependencies

- E26-S01 (Skills Schema & CRUD API) -- skill data must exist and be queryable

## Deliverables

- Skills loading integrated into turn processor and queue processor
- Prompt formatting module for skills context
- Daemon adapter integration for passing skills to agent CLI
- Tests for skills loading, formatting, and exclusion of disabled skills

## Files Modified/Created

- `apps/api/src/prompts/skills-context.ts` (new)
- `apps/api/src/services/turn-processor.ts` (modified)
- `apps/api/src/services/queue.ts` (modified)
- `packages/daemon/src/adapters/claude.ts` (modified)
